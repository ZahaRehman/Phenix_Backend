# Phenix Architecture - Comprehensive Flow Diagrams

This document provides detailed Mermaid flow diagrams covering all aspects of the Phenix insurance claims processing platform. These diagrams illustrate the system architecture, data flows, multi-tenancy, event-driven architecture, agent decisions, and more.

---

## Table of Contents

1. [System Architecture Overview](#1-system-architecture-overview)
2. [Request Lifecycle Flow](#2-request-lifecycle-flow)
3. [Multi-Tenant Data Isolation Flow](#3-multi-tenant-data-isolation-flow)
4. [Event-Driven Architecture Flow](#4-event-driven-architecture-flow)
5. [Agent Decision Flow](#5-agent-decision-flow)
6. [Claims Processing Flow](#6-claims-processing-flow)
7. [Evidence Upload & Validation Flow](#7-evidence-upload--validation-flow)
8. [Authentication & Authorization Flow](#8-authentication--authorization-flow)
9. [WebSocket/Real-time Communication Flow](#9-websocketreal-time-communication-flow)
10. [Database Schema Relationships](#10-database-schema-relationships)

---

## 1. System Architecture Overview

This diagram shows the high-level architecture of the Phenix platform, including all three applications (backend, Olivia admin frontend, Sophie user frontend) and their interactions with external services.

```mermaid
flowchart TB
    subgraph Frontends["Frontend Applications"]
        Sophie["Sophie Frontend<br/>(React + Vite)<br/>User Claims Interface<br/>ElevenLabs Voice AI"]
        Olivia["Olivia Frontend<br/>(React + Vite)<br/>Admin Monitoring Portal"]
    end

    subgraph Backend["Phenix Backend (NestJS)"]
        API["REST API<br/>/api/* endpoints"]
        WS["WebSocket Gateway<br/>Socket.IO<br/>/conversations namespace"]
        Guards["Guards Layer<br/>TenantGuard<br/>KeycloakAuthGuard"]
        Controllers["Controllers<br/>Claims, Evidence, Auth, etc."]
        Services["Services Layer<br/>Business Logic<br/>Event Emission"]
        Repos["Repositories<br/>Prisma Client<br/>Raw SQL Queries"]
    end

    subgraph Auth["Authentication Services"]
        Keycloak["Keycloak SSO<br/>JWT Token Issuer<br/>User Management<br/>Role-Based Access"]
    end

    subgraph Database["Database Layer"]
        Postgres["PostgreSQL<br/>Multi-Tenant Schemas<br/>Global: public schema<br/>Tenants: tenant_{slug}"]
    end

    subgraph Cache["Cache & Queue"]
        Redis["Redis<br/>Bull Queues<br/>Redis Streams<br/>Session Storage"]
    end

    subgraph Storage["Storage Services"]
        GCS["Google Cloud Storage<br/>Evidence Files<br/>Agent Decisions<br/>Signed URLs"]
    end

    subgraph AI["AI Services"]
        ElevenLabs["ElevenLabs<br/>Voice AI<br/>Conversational Agent"]
        OpenAI["OpenAI<br/>Embeddings<br/>Text Analysis"]
        VertexAI["Vertex AI Search<br/>Policy RAG<br/>Semantic Search"]
    end

    subgraph External["External Services"]
        Email["Resend<br/>Email Service"]
    end

    %% Frontend to Backend
    Sophie -->|"HTTP + WebSocket<br/>JWT Token<br/>X-Tenant-Id Header"| API
    Sophie -->|"Real-time Updates<br/>Conversation Events"| WS
    Olivia -->|"HTTP + WebSocket<br/>Admin JWT Token<br/>X-Tenant-Id Header"| API
    Olivia -->|"Monitor Conversations<br/>Admin Interventions"| WS

    %% Backend Internal Flow
    API --> Guards
    Guards --> Controllers
    Controllers --> Services
    Services --> Repos
    Repos --> Postgres

    %% WebSocket Flow
    WS --> Guards
    WS --> Services

    %% Authentication Flow
    Guards -->|"Verify JWT<br/>JWKS Validation"| Keycloak
    Services -->|"User Sync<br/>Role Lookup"| Keycloak

    %% Event System
    Services -->|"Emit Events<br/>EventEnvelope"| Redis
    Redis -->|"Redis Streams<br/>Consumer Groups"| Services

    %% Storage
    Services -->|"Upload Files<br/>Generate Signed URLs"| GCS
    Repos -->|"Store Decision Payloads"| GCS

    %% AI Integration
    Services -->|"Voice Conversations<br/>Agent Reasoning"| ElevenLabs
    Services -->|"Generate Embeddings<br/>Evidence Analysis"| OpenAI
    Services -->|"Policy Retrieval<br/>RAG Queries"| VertexAI

    %% External Services
    Services -->|"Send Emails<br/>Claim Access Links"| Email

    %% Cache Usage
    Services -->|"Queue Jobs<br/>Store Sessions<br/>Event Streams"| Redis

    style Sophie fill:#e1f5ff
    style Olivia fill:#fff4e1
    style Backend fill:#f0f0f0
    style Postgres fill:#336791
    style Redis fill:#dc382d
    style GCS fill:#4285f4
    style Keycloak fill:#2c3e50
```

**Key Components:**
- **Frontends**: Sophie (user-facing) and Olivia (admin) communicate via HTTP REST API and WebSocket
- **Backend**: NestJS application with layered architecture (Guards → Controllers → Services → Repositories)
- **Multi-Tenancy**: Schema-per-tenant isolation in PostgreSQL
- **Event-Driven**: Redis Streams for durable event processing
- **AI Integration**: ElevenLabs for voice, OpenAI for embeddings, Vertex AI for policy RAG

---

## 2. Request Lifecycle Flow

This diagram illustrates the complete HTTP request flow from frontend to backend, showing all interceptors, guards, and processing layers.

```mermaid
sequenceDiagram
    participant Client as Frontend Client<br/>(Sophie/Olivia)
    participant CORS as CORS Middleware
    participant Helmet as Helmet Security
    participant CorrID as CorrelationIdInterceptor
    participant Logging as LoggingInterceptor
    participant TenantGuard as TenantGuard
    participant AuthGuard as KeycloakAuthGuard
    participant Validation as ValidationPipe
    participant Controller as Controller
    participant Service as Service
    participant EventBus as EventBusService
    participant AuditLog as AuditLogService
    participant Repo as Repository
    participant Prisma as PrismaTenantClientFactory
    participant DB as PostgreSQL

    Client->>CORS: HTTP Request<br/>(Headers: Authorization, X-Tenant-Id)
    CORS->>Helmet: Security Headers
    Helmet->>CorrID: Extract/Generate<br/>Correlation ID
    CorrID->>Logging: Attach correlationId<br/>to request
    Logging->>TenantGuard: Extract X-Tenant-Id<br/>from headers
    
    TenantGuard->>Repo: Lookup tenant<br/>by slug
    Repo->>DB: SELECT FROM public.tenants<br/>WHERE slug = ?
    DB-->>Repo: Tenant record
    Repo-->>TenantGuard: Tenant object
    TenantGuard->>TenantGuard: Validate status = 'active'
    TenantGuard->>AuthGuard: Attach tenant<br/>to request
    
    AuthGuard->>AuthGuard: Extract Bearer token<br/>from Authorization header
    AuthGuard->>AuthGuard: Decode JWT<br/>(get kid from header)
    AuthGuard->>Keycloak: Fetch signing key<br/>via JWKS endpoint
    Keycloak-->>AuthGuard: Public key
    AuthGuard->>AuthGuard: Verify token signature<br/>& expiration
    AuthGuard->>AuthGuard: Extract user info<br/>(sub, email, groups)
    AuthGuard->>AuthGuard: Validate tenant access<br/>(check groups for tenant:slug)
    AuthGuard->>Validation: Attach user & tenant<br/>to request
    
    Validation->>Validation: Validate DTO<br/>(class-validator decorators)
    Validation->>Controller: Transform & validate<br/>request body
    
    Controller->>Service: Call service method<br/>(tenantSlug, dto, context)
    
    Service->>Repo: Repository operation<br/>(tenantSlug, data)
    Repo->>Prisma: PrismaTenantClientFactory<br/>.withTenant(tenantSlug, fn)
    Prisma->>DB: BEGIN TRANSACTION
    Prisma->>DB: SET LOCAL search_path<br/>TO tenant_{slug}, public
    Prisma->>DB: Execute SQL query<br/>(INSERT/UPDATE/SELECT)
    DB-->>Prisma: Query result
    Prisma->>DB: COMMIT TRANSACTION
    Prisma-->>Repo: Result data
    Repo-->>Service: Entity/Record
    
    Service->>AuditLog: Log mutation<br/>to audit_logs table
    AuditLog->>DB: INSERT INTO public.audit_logs<br/>(tenant_id, action, ...)
    DB-->>AuditLog: Success
    
    Service->>EventBus: Emit event<br/>eventBus.emitEvent(type, source, payload)
    EventBus->>EventBus: Create EventEnvelope<br/>(add metadata, correlationId)
    EventBus->>EventBus: Emit via EventEmitter2<br/>(in-memory listeners)
    EventBus->>Redis: Write to Redis Streams<br/>(durable, async consumers)
    
    Service-->>Controller: Return DTO
    Controller-->>Validation: Response data
    Validation-->>Logging: Log request/response<br/>(method, url, duration, correlationId)
    Logging-->>CorrID: Set X-Correlation-Id<br/>response header
    CorrID-->>CORS: HTTP Response
    CORS-->>Client: JSON Response<br/>+ Headers
```

**Key Steps:**
1. **CORS & Security**: Helmet adds security headers, CORS handles cross-origin requests
2. **Correlation ID**: Generated/extracted for request tracing across services
3. **Tenant Resolution**: TenantGuard extracts X-Tenant-Id and validates tenant exists and is active
4. **Authentication**: KeycloakAuthGuard verifies JWT token via JWKS and validates tenant access
5. **Validation**: DTOs validated using class-validator decorators
6. **Business Logic**: Service layer handles domain logic
7. **Data Access**: Repository uses PrismaTenantClientFactory.withTenant() for schema isolation
8. **Audit & Events**: All mutations logged to audit_logs and events emitted
9. **Response**: Logged with correlation ID and returned to client

---

## 3. Multi-Tenant Data Isolation Flow

This diagram shows how multi-tenancy is enforced through schema-per-tenant isolation using PostgreSQL search_path.

```mermaid
flowchart TD
    Start([HTTP Request<br/>X-Tenant-Id: demo-insurance]) --> TenantGuard[TenantGuard<br/>Extract tenant slug]
    
    TenantGuard --> LookupTenant[Lookup Tenant<br/>SELECT FROM public.tenants<br/>WHERE slug = 'demo-insurance']
    LookupTenant --> ValidateTenant{Tenant exists<br/>& status = 'active'?}
    
    ValidateTenant -->|No| Reject[401 Unauthorized<br/>Tenant not found/inactive]
    ValidateTenant -->|Yes| AttachTenant[Attach tenant object<br/>to request.tenant]
    
    AttachTenant --> ServiceCall[Service Method Called<br/>tenantSlug: 'demo-insurance']
    
    ServiceCall --> RepoCall[Repository Method<br/>withTenant(tenantSlug, fn)]
    
    RepoCall --> PrismaFactory[PrismaTenantClientFactory<br/>.withTenant()]
    
    PrismaFactory --> NormalizeSlug[Normalize Slug<br/>demo-insurance → demo_insurance<br/>Replace hyphens with underscores]
    
    NormalizeSlug --> BuildSchema[Build Schema Name<br/>tenant_demo_insurance]
    
    BuildSchema --> BeginTx[BEGIN TRANSACTION]
    
    BeginTx --> SetSearchPath["SET LOCAL search_path<br/>TO 'tenant_demo_insurance', public"]
    
    SetSearchPath --> ExecuteQuery[Execute SQL Query<br/>SELECT/INSERT/UPDATE/DELETE<br/>on tenant schema tables]
    
    ExecuteQuery --> QueryResult{Query Result}
    
    QueryResult --> CommitTx[COMMIT TRANSACTION<br/>search_path resets]
    
    CommitTx --> ReturnData[Return Data<br/>to Service]
    
    ReturnData --> ServiceReturn[Service Returns DTO]
    
    ServiceReturn --> End([Response Sent])
    
    subgraph GlobalSchema["Global Schema (public)"]
        TenantsTable[tenants table<br/>tenant_schemas table<br/>audit_logs table]
    end
    
    subgraph TenantSchema["Tenant Schema (tenant_demo_insurance)"]
        ClaimsTable[claims table<br/>claim_items table<br/>evidence table<br/>users table<br/>sessions table<br/>agent_decisions table]
    end
    
    LookupTenant -.->|Read Only| GlobalSchema
    ExecuteQuery -.->|Isolated Access| TenantSchema
    
    style TenantGuard fill:#ffeb3b
    style PrismaFactory fill:#4caf50
    style SetSearchPath fill:#2196f3
    style TenantSchema fill:#e1f5ff
    style GlobalSchema fill:#fff4e1
```

**Isolation Mechanism:**
- **Tenant Resolution**: Tenant slug extracted from X-Tenant-Id header
- **Schema Naming**: `tenant_{normalized_slug}` (hyphens → underscores)
- **Transaction Isolation**: `SET LOCAL search_path` scopes all queries within transaction
- **No Cross-Tenant Access**: Queries automatically resolve to tenant schema, cannot access other tenants
- **Global Tables**: Accessed via explicit `public.` prefix (tenants, audit_logs)

**Example:**
- Request with `X-Tenant-Id: demo-insurance` → queries execute against `tenant_demo_insurance` schema
- All `SELECT * FROM claims` queries automatically resolve to `tenant_demo_insurance.claims`
- Cannot accidentally query another tenant's data

---

## 4. Event-Driven Architecture Flow

This diagram illustrates the event-driven architecture with dual delivery (EventEmitter2 for in-process and Redis Streams for durable async processing).

```mermaid
flowchart TB
    ServiceAction[Service Action<br/>e.g., ClaimsService.createClaim] --> StateChange[State Change<br/>Database Mutation]
    
    StateChange --> CreateEnvelope[EventBusService.createEnvelope<br/>type: 'claim.created'<br/>source: 'claims'<br/>payload: ClaimCreatedPayload<br/>tenantId, correlationId, timestamp]
    
    CreateEnvelope --> EmitEvent[EventBusService.emit<br/>EventEnvelope]
    
    EmitEvent --> DualDelivery{Dual Delivery}
    
    DualDelivery -->|Path 1: In-Memory| EventEmitter2[EventEmitter2<br/>Immediate Delivery<br/>Wildcard: 'claim.created']
    DualDelivery -->|Path 2: Durable| RedisAdapter[RedisEventAdapter<br/>writeEvent]
    
    EventEmitter2 --> Listener1[@OnEvent Decorator<br/>In-Process Listener 1]
    EventEmitter2 --> Listener2[@OnEvent Decorator<br/>In-Process Listener 2]
    EventEmitter2 --> ListenerN[@OnEvent Decorator<br/>In-Process Listener N]
    
    Listener1 --> Handler1[Handler Logic<br/>Update cache, send notification]
    Listener2 --> Handler2[Handler Logic<br/>Trigger webhook]
    ListenerN --> HandlerN[Handler Logic<br/>Update analytics]
    
    RedisAdapter --> XADD[XADD phenix:events<br/>Stream ID: auto-generated<br/>Fields: id, type, source,<br/>payload JSON, metadata JSON]
    
    XADD --> RedisStream[Redis Stream<br/>phenix:events<br/>Durable Event Log]
    
    RedisStream --> ConsumerGroup[Consumer Group<br/>phenix:event-consumers]
    
    ConsumerGroup --> Worker1[Worker Process 1<br/>XREADGROUP<br/>Process async jobs]
    ConsumerGroup --> Worker2[Worker Process 2<br/>XREADGROUP<br/>Process async jobs]
    ConsumerGroup --> WorkerN[Worker Process N<br/>XREADGROUP<br/>Process async jobs]
    
    Worker1 --> AsyncJob1[Async Job Handler<br/>Email sending,<br/>AI processing,<br/>External API calls]
    Worker2 --> AsyncJob2[Async Job Handler<br/>Evidence validation,<br/>Embedding generation]
    WorkerN --> AsyncJobN[Async Job Handler<br/>Report generation]
    
    subgraph EventEnvelope["EventEnvelope Structure"]
        EnvelopeFields[id: UUID<br/>type: 'claim.created'<br/>source: 'claims'<br/>timestamp: ISO8601<br/>tenantId: UUID<br/>actor: {id, role}<br/>payload: ClaimCreatedPayload<br/>metadata: {correlationId, ...}]
    end
    
    CreateEnvelope -.->|Creates| EventEnvelope
    
    style EventEmitter2 fill:#4caf50
    style RedisStream fill:#dc382d
    style ConsumerGroup fill:#ff9800
    style EventEnvelope fill:#e1f5ff
```

**Event Flow:**
1. **Service Action**: Business logic performs state change (e.g., creates claim)
2. **Envelope Creation**: EventBusService wraps payload in EventEnvelope with metadata
3. **Dual Delivery**:
   - **EventEmitter2**: Immediate in-process delivery to @OnEvent listeners
   - **Redis Streams**: Durable storage for async processing across processes
4. **In-Process Listeners**: Handle events synchronously (cache updates, notifications)
5. **Async Workers**: Consumer groups read from Redis Streams and process heavy work (AI, emails, external APIs)

**Event Naming Convention:**
- Past tense: `claim.created`, `evidence.uploaded`, `user.registered`
- Dot notation: `module.action`
- Includes correlationId for tracing

---

## 5. Agent Decision Flow

This diagram shows how AI agents make decisions, log reasoning traces, and interact with tools and other agents.

```mermaid
flowchart TB
    UserInput[User Input<br/>Voice/Text Message] --> AgentInvoke[Agent.reason<br/>context, input]
    
    AgentInvoke --> LoadContext[Load Context<br/>AgentContext:<br/>- tenantId<br/>- userId<br/>- sessionId<br/>- claimId<br/>- correlationId]
    
    LoadContext --> GatherData[Gather Context Data]
    
    GatherData --> LoadClaim[Load Claim Data<br/>Repository.findByClaimId]
    GatherData --> LoadUser[Load User Data<br/>Repository.findByUserId]
    GatherData --> LoadPolicies[Load Policies<br/>PolicyAgent.retrieve]
    GatherData --> LoadHistory[Load Conversation History<br/>MemoryService.getHistory]
    
    LoadClaim --> ReasoningStart[Start Reasoning Trace<br/>reasoning: ReasoningTrace[]]
    LoadUser --> ReasoningStart
    LoadPolicies --> ReasoningStart
    LoadHistory --> ReasoningStart
    
    ReasoningStart --> Step1[Reasoning Step 1<br/>thought: 'Detected intent: evidence_upload'<br/>action: 'analyze_intent']
    
    Step1 --> DecisionPoint{Decision Type?}
    
    DecisionPoint -->|call_tool| ToolExecution[Call Tool<br/>toolRegistry.execute<br/>toolName: 'create_evidence']
    DecisionPoint -->|call_agent| AgentDelegation[Call Agent<br/>callAgent(context, 'evaluation', input)]
    DecisionPoint -->|update_memory| MemoryUpdate[Update Memory<br/>MemoryService.store]
    DecisionPoint -->|generate_output| OutputGeneration[Generate Output<br/>Response to user]
    
    ToolExecution --> ToolImpl[Tool Implementation<br/>CreateEvidenceTool.execute]
    ToolImpl --> ToolService[Tool Calls Service<br/>EvidenceService.uploadEvidence]
    ToolService --> ToolResult[Tool Result<br/>success: true/false<br/>data: {...}]
    ToolResult --> LogToolDecision[Log Tool Decision<br/>decisionType: 'call_tool'<br/>toolName: 'create_evidence'<br/>parentDecisionId: parent.id]
    
    AgentDelegation --> EvalAgent[Evaluation Agent<br/>Agent.reason]
    EvalAgent --> EvalReasoning[Evaluation Reasoning<br/>Analyze evidence,<br/>generate embeddings]
    EvalReasoning --> EvalResult[Evaluation Result<br/>analysis: {...}]
    EvalResult --> LogAgentDecision[Log Agent Decision<br/>decisionType: 'call_agent'<br/>agentId: 'evaluation'<br/>parentDecisionId: parent.id]
    
    MemoryUpdate --> MemoryStore[Store in Memory<br/>ConversationRepository.save]
    MemoryStore --> LogMemoryDecision[Log Memory Decision<br/>decisionType: 'update_memory']
    
    OutputGeneration --> LogOutputDecision[Log Output Decision<br/>decisionType: 'generate_output']
    
    LogToolDecision --> DecisionLogger[DecisionLoggerService<br/>logDecision]
    LogAgentDecision --> DecisionLogger
    LogMemoryDecision --> DecisionLogger
    LogOutputDecision --> DecisionLogger
    
    DecisionLogger --> CreateDecision[Create Decision Record<br/>decisionId: UUID<br/>sessionId, agentId<br/>decisionType, parentDecisionId<br/>reasoningTrace: JSON]
    
    CreateDecision --> StoreGCS[Store Full Payload in GCS<br/>gs://bucket/decisions/<br/>{sessionId}/{decisionId}.json]
    
    StoreGCS --> IndexDB[Index in Database<br/>INSERT INTO agent_decisions<br/>decision_id, session_id,<br/>agent_id, gcs_path, status]
    
    IndexDB --> BuildDAG[Build Decision DAG<br/>parent_decision_id links<br/>Enable traceability]
    
    BuildDAG --> ReturnResult[Return Result<br/>output: {...}<br/>reasoning: ReasoningTrace[]]
    
    ReturnResult --> UserResponse[User Response<br/>Voice/Text Output]
    
    subgraph DecisionStorage["Decision Storage"]
        GCSBucket[GCS Bucket<br/>Full decision payloads<br/>Reasoning traces<br/>Tool results]
        DecisionTable[agent_decisions table<br/>Index only<br/>gcs_path reference]
    end
    
    StoreGCS -.->|Stores| GCSBucket
    IndexDB -.->|Indexes| DecisionTable
    
    style AgentInvoke fill:#4caf50
    style DecisionLogger fill:#ff9800
    style GCSBucket fill:#4285f4
    style DecisionTable fill:#336791
```

**Agent Decision Process:**
1. **Context Loading**: Agent gathers claim, user, policies, and conversation history
2. **Reasoning Steps**: Each step recorded in ReasoningTrace array (thought, action)
3. **Decision Types**:
   - **call_tool**: Execute registered tool (e.g., create_evidence, retrieve_policy)
   - **call_agent**: Delegate to another agent (e.g., Voice → Evaluation)
   - **update_memory**: Store conversation context
   - **generate_output**: Return response to user
4. **Decision Logging**: All decisions logged with:
   - Unique decisionId
   - Parent decision ID (for DAG construction)
   - Reasoning trace (JSON)
   - Full payload stored in GCS
   - Index entry in agent_decisions table
5. **Traceability**: Complete decision DAG can be reconstructed from parent_decision_id links

---

## 6. Claims Processing Flow

This diagram shows the complete claims creation and processing workflow.

```mermaid
flowchart TD
    Start([POST /api/claims<br/>CreateClaimDto]) --> ValidateDTO[Validate DTO<br/>class-validator<br/>Required fields, types]
    
    ValidateDTO -->|Invalid| ValidationError[400 Bad Request<br/>Validation errors]
    ValidateDTO -->|Valid| GenerateClaimId[Generate Claim ID<br/>Format: PHX-YYYY-XXX<br/>Year + Sequence Number]
    
    GenerateClaimId --> CreateClaim[ClaimsRepository.create<br/>INSERT INTO claims<br/>tenant_{slug}.claims]
    
    CreateClaim --> CreateItems[ClaimItemsRepository.createMany<br/>INSERT INTO claim_items<br/>For each item in dto.items]
    
    CreateItems --> AddTimeline[Add Timeline Entry<br/>claim_timeline table<br/>action: 'claim.created'<br/>description: 'Claim created']
    
    AddTimeline --> AuditLog[AuditLogService.log<br/>INSERT INTO public.audit_logs<br/>action: 'claim.created'<br/>resource_type: 'claim'<br/>resource_id: claimId]
    
    AuditLog --> EmitEvent[EventBusService.emitEvent<br/>type: 'claim.created'<br/>payload: ClaimCreatedPayload]
    
    EmitEvent --> EventListeners[Event Listeners<br/>@OnEvent listeners<br/>Handle claim.created]
    
    EventListeners --> UpdateCache[Update Cache<br/>Invalidate claim lists]
    EventListeners --> SendNotification[Send Notification<br/>Email/SMS if configured]
    
    CreateClaim --> ReturnClaim[Return ClaimDto<br/>With claim items]
    
    ReturnClaim --> End([201 Created<br/>ClaimDto Response])
    
    subgraph ClaimData["Claim Data Structure"]
        ClaimRecord[claims table<br/>claim_id, user_id<br/>claimant_name, insurer_name<br/>policy_number, status<br/>claim_description, etc.]
        ItemsRecord[claim_items table<br/>id, claim_id<br/>item_number, category<br/>description, estimated_value<br/>status, notes]
        TimelineRecord[claim_timeline table<br/>id, claim_id<br/>action, description<br/>user_id, actor_type<br/>metadata JSONB]
    end
    
    CreateClaim -.->|Creates| ClaimRecord
    CreateItems -.->|Creates| ItemsRecord
    AddTimeline -.->|Creates| TimelineRecord
    
    subgraph StatusFlow["Claim Status Flow"]
        Pending[status: 'pending'<br/>Initial state]
        Ongoing[status: 'ongoing'<br/>In progress]
        Approved[status: 'approved'<br/>Approved by admin]
        Rejected[status: 'rejected'<br/>Rejected by admin]
        Closed[status: 'closed'<br/>Completed]
    end
    
    CreateClaim -.->|Sets| Pending
    Pending -->|Evidence uploaded| Ongoing
    Ongoing -->|Admin approves| Approved
    Ongoing -->|Admin rejects| Rejected
    Approved -->|Finalized| Closed
    Rejected -->|Finalized| Closed
    
    style CreateClaim fill:#4caf50
    style AuditLog fill:#ff9800
    style EmitEvent fill:#2196f3
    style ClaimRecord fill:#e1f5ff
```

**Claims Processing Steps:**
1. **Validation**: DTO validated for required fields and types
2. **Claim ID Generation**: Auto-generated format `PHX-YYYY-XXX` (year + sequence)
3. **Claim Creation**: Insert into `claims` table with all claim details
4. **Items Creation**: Bulk insert claim items into `claim_items` table
5. **Timeline Entry**: Audit trail entry for claim creation
6. **Audit Logging**: Global audit log entry in `public.audit_logs`
7. **Event Emission**: `claim.created` event emitted for other modules
8. **Event Handlers**: Listeners update cache, send notifications, trigger workflows

**Status Transitions:**
- `pending` → `ongoing` (when evidence uploaded)
- `ongoing` → `approved`/`rejected` (admin decision)
- `approved`/`rejected` → `closed` (finalized)

---

## 7. Evidence Upload & Validation Flow

This diagram shows the complete evidence upload process including file validation, GCS storage, embedding generation, and deduplication.

```mermaid
flowchart TB
    Start([POST /api/evidence<br/>Multipart Form Data<br/>file, claimId, claimItemId]) --> ValidateFile[Validate File<br/>Type: image/jpeg, image/png<br/>Size: Max 50MB<br/>Content validation]
    
    ValidateFile -->|Invalid| FileError[400 Bad Request<br/>Invalid file type/size]
    ValidateFile -->|Valid| ValidateClaim[Validate Claim & Item<br/>Check claim exists<br/>Check claimItem belongs to claim]
    
    ValidateClaim -->|Not Found| ClaimError[404 Not Found<br/>Claim/Item not found]
    ValidateClaim -->|Valid| GenerateFileName[Generate File Name<br/>Sanitize originalname<br/>Add UUID prefix]
    
    GenerateFileName --> UploadGCS[Upload to GCS<br/>Path: {tenantSlug}/{claimId}/{fileName}<br/>Generate signed URL]
    
    UploadGCS --> CreateEvidence[Create Evidence Record<br/>INSERT INTO evidence<br/>evidence_id, claim_id,<br/>claim_item_id, file_path,<br/>gcs_url, evidence_type]
    
    CreateEvidence --> GenerateEmbedding[Generate Embedding<br/>OpenAI API<br/>text-embedding-3-small<br/>Vector: 1536 dimensions]
    
    GenerateEmbedding --> SimilaritySearch[Similarity Search<br/>Query existing embeddings<br/>Cosine similarity threshold: 0.95<br/>Check for duplicates]
    
    SimilaritySearch --> DuplicateCheck{Duplicate<br/>Found?}
    
    DuplicateCheck -->|Yes| MarkDuplicate[Mark as Duplicate<br/>Update evidence status<br/>link to original evidence]
    DuplicateCheck -->|No| StoreEmbedding[Store Embedding<br/>INSERT INTO evidence_embeddings<br/>evidence_id, embedding vector]
    
    MarkDuplicate --> IndexRedis[Index in Redis<br/>RedisEvidenceIndexService<br/>Store evidence metadata<br/>TTL: 24 hours]
    StoreEmbedding --> IndexRedis
    
    IndexRedis --> AnalyzeEvidence[Analyze Evidence<br/>Optional: AI analysis<br/>Extract metadata,<br/>Validate quality]
    
    AnalyzeEvidence --> EmitEvent[Emit Event<br/>evidence.uploaded<br/>EvidenceUploadedPayload]
    
    EmitEvent --> UpdateClaimItem[Update Claim Item<br/>Mark evidence received<br/>Update status if needed]
    
    UpdateClaimItem --> AuditLog[Audit Log<br/>action: 'evidence.uploaded'<br/>resource_type: 'evidence']
    
    AuditLog --> ReturnEvidence[Return EvidenceDto<br/>With signed URL<br/>Analysis results]
    
    ReturnEvidence --> End([201 Created<br/>EvidenceDto Response])
    
    subgraph Storage["Storage Layer"]
        GCSBucket[GCS Bucket<br/>Evidence Files<br/>Path Structure:<br/>{tenant}/{claimId}/{file}]
        EmbeddingTable[evidence_embeddings table<br/>evidence_id<br/>embedding vector<br/>pgvector extension]
        RedisIndex[Redis Index<br/>evidence:{id}<br/>claim:{claimId}:evidence<br/>TTL: 24h]
    end
    
    UploadGCS -.->|Stores| GCSBucket
    StoreEmbedding -.->|Stores| EmbeddingTable
    IndexRedis -.->|Indexes| RedisIndex
    
    subgraph Deduplication["Deduplication Process"]
        VectorSearch[Vector Similarity Search<br/>SELECT * FROM evidence_embeddings<br/>WHERE embedding <-> query_embedding<br/>< 0.05 distance<br/>ORDER BY distance LIMIT 1]
        ThresholdCheck{Distance < 0.05<br/>Cosine Similarity > 0.95?}
        LinkOriginal[Link to Original<br/>UPDATE evidence<br/>SET duplicate_of = original_id]
    end
    
    SimilaritySearch --> VectorSearch
    VectorSearch --> ThresholdCheck
    ThresholdCheck -->|Match| LinkOriginal
    ThresholdCheck -->|No Match| StoreEmbedding
    
    style UploadGCS fill:#4285f4
    style GenerateEmbedding fill:#4caf50
    style SimilaritySearch fill:#ff9800
    style GCSBucket fill:#e1f5ff
    style EmbeddingTable fill:#fff4e1
```

**Evidence Upload Process:**
1. **File Validation**: Type (image/jpeg, image/png, etc.), size (max 50MB), content validation
2. **Claim Validation**: Verify claim and claim item exist and belong together
3. **GCS Upload**: Upload file to Google Cloud Storage with tenant/claim structure
4. **Evidence Record**: Create database record with metadata
5. **Embedding Generation**: Generate vector embedding using OpenAI
6. **Deduplication**: Vector similarity search to detect duplicate evidence
7. **Redis Indexing**: Store metadata in Redis for fast lookup (24h TTL)
8. **Analysis**: Optional AI analysis for quality/validity
9. **Event Emission**: Emit `evidence.uploaded` event
10. **Status Update**: Update claim item status if evidence requirements met

**Deduplication Logic:**
- Uses cosine similarity on embeddings
- Threshold: distance < 0.05 (similarity > 0.95)
- Links duplicate evidence to original
- Prevents processing same file multiple times

---

## 8. Authentication & Authorization Flow

This diagram shows the complete authentication flow using Keycloak SSO and JWT tokens.

```mermaid
sequenceDiagram
    participant Client as Frontend Client
    participant Backend as NestJS Backend
    participant AuthService as AuthService
    participant Keycloak as Keycloak SSO
    participant TenantDB as Tenant Database
    participant GlobalDB as Global Database

    Client->>Backend: POST /api/auth/login<br/>{email, password, tenantSlug}
    
    Backend->>AuthService: login(tenantSlug, dto, context)
    
    AuthService->>Keycloak: POST /realms/{realm}/protocol/openid-connect/token<br/>grant_type: password<br/>username, password, client_id, client_secret
    
    Keycloak->>Keycloak: Validate Credentials<br/>Check user exists<br/>Verify password
    
    Keycloak-->>AuthService: Token Response<br/>{access_token, refresh_token,<br/>expires_in, token_type}
    
    AuthService->>AuthService: Decode JWT Token<br/>Extract: sub, email, groups,<br/>tenantId, exp, iat
    
    AuthService->>KeycloakSyncService: syncUserFromToken<br/>(tenantSlug, decodedToken)
    
    KeycloakSyncService->>TenantDB: Check if user exists<br/>SELECT FROM users<br/>WHERE keycloak_id = sub
    
    TenantDB-->>KeycloakSyncService: User record or null
    
    alt User Not Found
        KeycloakSyncService->>TenantDB: INSERT INTO users<br/>email, keycloak_id, metadata
        TenantDB-->>KeycloakSyncService: New user created
    end
    
    KeycloakSyncService->>TenantDB: INSERT INTO sessions<br/>user_id, keycloak_session_id,<br/>keycloak_refresh_token_hash, expires_at
    
    TenantDB-->>KeycloakSyncService: Session created
    
    KeycloakSyncService-->>AuthService: User & Session records
    
    AuthService-->>Backend: LoginResponseDto<br/>{accessToken, refreshToken,<br/>user: UserDto, expiresIn}
    
    Backend-->>Client: 200 OK<br/>LoginResponseDto
    
    Note over Client: Store tokens<br/>Use accessToken in Authorization header
    
    Client->>Backend: Subsequent Requests<br/>Authorization: Bearer {accessToken}<br/>X-Tenant-Id: {tenantSlug}
    
    Backend->>KeycloakAuthGuard: Verify Token
    
    KeycloakAuthGuard->>KeycloakAuthGuard: Extract Bearer token<br/>from Authorization header
    
    KeycloakAuthGuard->>KeycloakAuthGuard: Decode JWT header<br/>Extract 'kid' (key ID)
    
    KeycloakAuthGuard->>Keycloak: GET /realms/{realm}/protocol/openid-connect/certs<br/>JWKS endpoint
    
    Keycloak-->>KeycloakAuthGuard: JWKS Response<br/>{keys: [{kid, n, e, ...}]}
    
    KeycloakAuthGuard->>KeycloakAuthGuard: Find signing key<br/>Match 'kid' from token
    
    KeycloakAuthGuard->>KeycloakAuthGuard: Verify token signature<br/>jwt.verify(token, publicKey,<br/>algorithms: ['RS256'])
    
    KeycloakAuthGuard->>KeycloakAuthGuard: Validate token claims<br/>iss: matches Keycloak realm<br/>exp: not expired<br/>aud: matches client_id
    
    KeycloakAuthGuard->>KeycloakAuthGuard: Extract user info<br/>sub: Keycloak user ID<br/>email: user email<br/>groups: ['tenant:demo-insurance', ...]
    
    KeycloakAuthGuard->>KeycloakAuthGuard: Validate tenant access<br/>Check groups contain<br/>'tenant:{tenantSlug}'
    
    alt Tenant Access Valid
        KeycloakAuthGuard->>KeycloakAuthGuard: Attach user to request<br/>request.user = {id, email, groups}
        KeycloakAuthGuard-->>Backend: Allow request
    else Tenant Access Invalid
        KeycloakAuthGuard-->>Backend: 401 Unauthorized<br/>No access to tenant
    end
    
    Backend->>Controller: Process request<br/>req.user available
```

**Authentication Flow:**
1. **Login Request**: Client sends email, password, tenantSlug
2. **Keycloak Authentication**: Backend calls Keycloak token endpoint with credentials
3. **Token Response**: Keycloak returns access_token and refresh_token
4. **User Sync**: Backend syncs user to tenant database if not exists
5. **Session Creation**: Create session record with Keycloak session ID and refresh token hash
6. **Token Return**: Return tokens to client for storage

**Authorization Flow (Subsequent Requests):**
1. **Token Extraction**: Extract Bearer token from Authorization header
2. **JWKS Lookup**: Fetch public key from Keycloak JWKS endpoint using 'kid'
3. **Signature Verification**: Verify JWT signature using public key (RS256)
4. **Claim Validation**: Validate issuer, expiration, audience
5. **Tenant Access Check**: Verify user's groups contain `tenant:{tenantSlug}`
6. **Request Processing**: Attach user to request, allow/deny access

**Security Features:**
- JWT tokens signed with RS256 (asymmetric encryption)
- Token expiration enforced
- Tenant isolation via group membership
- Session tracking in database
- Refresh token hashing for security

---

## 9. WebSocket/Real-time Communication Flow

This diagram shows the WebSocket connection establishment and real-time message flow using Socket.IO.

```mermaid
sequenceDiagram
    participant Client as Frontend Client<br/>(Sophie/Olivia)
    participant WSGateway as ConversationsGateway<br/>(Socket.IO)
    participant TenantRepo as TenantsRepository
    participant SocketService as SocketChatService
    participant ConvRepo as ConversationsRepository
    participant EventBus as EventBusService
    participant OtherClients as Other Connected Clients

    Client->>WSGateway: WebSocket Connection<br/>Query: ?tenantId=demo-insurance<br/>Authorization: Bearer {token}
    
    WSGateway->>WSGateway: Extract tenantId<br/>from query params
    
    WSGateway->>TenantRepo: findBySlug(tenantSlug)
    TenantRepo-->>WSGateway: Tenant record
    
    WSGateway->>WSGateway: Validate tenant<br/>status === 'active'
    
    WSGateway->>WSGateway: Decode JWT token<br/>Extract user ID from payload
    
    WSGateway->>WSGateway: Attach tenant & user<br/>to socket.data
    
    WSGateway-->>Client: Connection Established<br/>socket.id assigned
    
    Client->>WSGateway: join_conversation<br/>{conversationId: 'conv-123'}
    
    WSGateway->>ConvRepo: findById(tenantSlug, conversationId)
    ConvRepo-->>WSGateway: Conversation record
    
    WSGateway->>SocketService: joinRoom(socket, conversationId)
    
    SocketService->>SocketService: Generate room name<br/>room: 'conversation:conv-123'
    
    SocketService->>WSGateway: socket.join(room)
    
    WSGateway-->>Client: joined_conversation<br/>{conversationId: 'conv-123'}
    
    Note over Client: Client can now send/receive<br/>messages in this conversation
    
    Client->>WSGateway: send_message<br/>{conversationId, content, type}
    
    WSGateway->>ConvRepo: Save message<br/>INSERT INTO messages<br/>conversation_id, content, type
    
    ConvRepo-->>WSGateway: Message saved
    
    WSGateway->>EventBus: Emit event<br/>message.sent<br/>MessageSentPayload
    
    WSGateway->>WSGateway: Broadcast to room<br/>socket.to(room).emit<br/>('message_received', message)
    
    WSGateway-->>OtherClients: message_received<br/>{conversationId, message}
    
    WSGateway-->>Client: message_sent<br/>{messageId, status: 'sent'}
    
    Note over OtherClients: Real-time update<br/>Other clients see message<br/>immediately
    
    OtherClients->>OtherClients: Update UI<br/>Display new message
    
    Note over Client: Admin Intervention<br/>(Olivia only)
    
    OtherClients->>WSGateway: admin_message<br/>{conversationId, content,<br/>type: 'admin_intervention'}
    
    WSGateway->>ConvRepo: Save admin message
    
    WSGateway->>WSGateway: Broadcast admin message<br/>to conversation room
    
    WSGateway-->>Client: message_received<br/>{type: 'admin_intervention', content}
    
    Note over Client: Connection Lifecycle
    
    Client->>WSGateway: leave_conversation<br/>{conversationId}
    
    WSGateway->>SocketService: leaveRoom(socket, conversationId)
    
    SocketService->>WSGateway: socket.leave(room)
    
    WSGateway-->>Client: left_conversation<br/>{conversationId}
    
    Client->>WSGateway: Disconnect
    
    WSGateway->>WSGateway: handleDisconnect<br/>Clean up socket data
    
    WSGateway-->>Client: Connection Closed
```

**WebSocket Flow:**
1. **Connection**: Client connects with tenantId in query params and JWT token
2. **Tenant Validation**: Gateway validates tenant exists and is active
3. **User Extraction**: Decode JWT to get user ID
4. **Room Joining**: Client joins conversation room for real-time updates
5. **Message Broadcasting**: Messages sent to room, all clients receive updates
6. **Admin Intervention**: Olivia can send admin messages to conversations
7. **Disconnection**: Clean disconnect handling

**Room Structure:**
- Room name: `conversation:{conversationId}`
- All clients in same conversation join same room
- Messages broadcast to all room members
- Supports multiple conversations per client

**Use Cases:**
- Real-time chat between Sophie and users
- Admin monitoring (Olivia sees all conversations)
- Admin interventions (Olivia can send messages)
- Status updates (evidence uploaded, claim status changed)

---

## 10. Database Schema Relationships

This diagram shows the database schema structure with global and tenant schemas and their relationships.

```mermaid
erDiagram
    %% Global Schema (public)
    tenants ||--o{ tenant_schemas : "has"
    tenants ||--o{ audit_logs : "generates"
    
    tenants {
        uuid id PK
        text slug UK
        text name
        jsonb config
        text status
        timestamptz created_at
        timestamptz updated_at
    }
    
    tenant_schemas {
        bigserial id PK
        uuid tenant_id FK
        text schema_name UK
        integer migrated_version
        timestamptz created_at
    }
    
    audit_logs {
        bigserial id PK
        uuid tenant_id
        uuid user_id
        text action
        text resource_type
        text resource_id
        jsonb changes
        uuid correlation_id
        timestamptz created_at
    }
    
    %% Tenant Schema (tenant_{slug})
    users ||--o{ sessions : "has"
    users ||--o{ user_role : "has"
    users ||--o{ claims : "creates"
    
    roles ||--o{ user_role : "assigned_to"
    
    claims ||--o{ claim_items : "contains"
    claims ||--o{ evidence : "has"
    claims ||--o{ claim_timeline : "tracks"
    claims ||--o{ valuations : "has"
    
    claim_items ||--o{ evidence : "belongs_to"
    claim_items ||--o{ item_evaluations : "has"
    
    evidence ||--o{ evidence_embeddings : "has"
    
    conversations ||--o{ messages : "contains"
    conversations ||--o{ agent_decisions : "tracks"
    
    users {
        uuid id PK
        text email UK
        text password_hash
        text keycloak_id
        jsonb metadata
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    
    sessions {
        uuid id PK
        uuid user_id FK
        text keycloak_session_id
        text keycloak_refresh_token_hash
        timestamptz expires_at
        inet ip_address
        text user_agent
        boolean is_active
        timestamptz last_activity
        timestamptz created_at
    }
    
    roles {
        uuid id PK
        text name UK
        text description
        timestamptz created_at
        timestamptz updated_at
    }
    
    user_role {
        uuid id PK
        uuid user_id FK
        uuid role_id FK
        timestamptz created_at
    }
    
    claims {
        bigserial id PK
        text claim_id UK
        uuid user_id FK
        text claimant_name
        text claimant_email
        text insurer_name
        text policy_number
        text status
        text summary
        text claim_description
        integer number_of_claim_items
        numeric excess
        numeric per_item_limit
        numeric policy_limit
        boolean delegated_authority
        text insured_first_name
        text insured_last_name
        text contact_first_name
        text contact_last_name
        text relationship_to_insured
        text contact_email
        text contact_mobile
        text contact_home_phone
        text preferred_contact
        text brokerage
        boolean is_demo
        timestamptz created_at
        timestamptz updated_at
    }
    
    claim_items {
        bigserial id PK
        text claim_id FK
        integer item_number
        text category
        text description
        numeric estimated_value
        text status
        text notes
        timestamptz created_at
        timestamptz updated_at
    }
    
    evidence {
        uuid id PK
        text evidence_id UK
        text claim_id FK
        bigint claim_item_id FK
        text evidence_type
        text file_path
        text gcs_url
        text signed_url
        timestamptz signed_url_expires_at
        text audit_status
        jsonb metadata
        text duplicate_of
        timestamptz created_at
        timestamptz updated_at
    }
    
    evidence_embeddings {
        uuid id PK
        uuid evidence_id FK
        vector embedding
        timestamptz created_at
    }
    
    claim_timeline {
        bigserial id PK
        text claim_id FK
        text action
        text description
        uuid user_id
        text actor_type
        jsonb metadata
        timestamptz created_at
    }
    
    valuations {
        bigserial id PK
        text claim_id FK
        text valuation_type
        numeric amount
        text currency
        text status
        jsonb details
        timestamptz created_at
        timestamptz updated_at
    }
    
    item_evaluations {
        bigserial id PK
        bigint claim_item_id FK
        text evaluation_type
        text status
        jsonb analysis
        timestamptz created_at
        timestamptz updated_at
    }
    
    conversations {
        uuid id PK
        text conversation_id UK
        text claim_id FK
        uuid user_id FK
        text status
        jsonb metadata
        timestamptz started_at
        timestamptz ended_at
        timestamptz created_at
        timestamptz updated_at
    }
    
    messages {
        uuid id PK
        text conversation_id FK
        text role
        text content
        text message_type
        jsonb metadata
        timestamptz created_at
    }
    
    agent_decisions {
        uuid id PK
        text decision_id UK
        uuid session_id
        text agent_id
        text gcs_path
        timestamptz timestamp
        text status
    }
    
    organizations {
        uuid id PK
        text org_name
        jsonb settings
        timestamptz created_at
        timestamptz updated_at
    }
    
    org_policies {
        uuid id PK
        uuid org_id FK
        text policy_name
        text policy_content
        uuid vertex_ai_doc_id UK
        text category
        jsonb tags
        integer version
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
```

**Schema Structure:**

**Global Schema (public):**
- `tenants`: Registry of all tenant organizations
- `tenant_schemas`: Tracks created tenant schemas and migration versions
- `audit_logs`: Global audit trail (Gold tier logging)

**Tenant Schema (tenant_{slug}):**
- **Authentication**: `users`, `sessions`, `roles`, `user_role`
- **Claims Domain**: `claims`, `claim_items`, `claim_timeline`, `valuations`, `item_evaluations`
- **Evidence**: `evidence`, `evidence_embeddings` (with pgvector)
- **Conversations**: `conversations`, `messages`
- **Agents**: `agent_decisions` (index only, full payloads in GCS)
- **Organizations**: `organizations`, `org_policies` (policy documents with Vertex AI linking)

**Key Relationships:**
- One tenant → Many tenant schemas
- One user → Many sessions, Many claims
- One claim → Many claim_items, Many evidence, Many timeline entries
- One claim_item → Many evidence, Many item_evaluations
- One evidence → One embedding (for deduplication)
- One conversation → Many messages, Many agent_decisions

**Multi-Tenancy:**
- Each tenant has isolated schema: `tenant_{normalized_slug}`
- Global tables accessed via `public.` prefix
- No cross-tenant joins possible due to search_path isolation

---

## Summary

These diagrams provide a comprehensive view of the Phenix insurance claims processing platform:

1. **System Architecture**: High-level overview of all components and their interactions
2. **Request Lifecycle**: Complete HTTP request flow with interceptors, guards, and processing layers
3. **Multi-Tenancy**: Schema-per-tenant isolation mechanism using PostgreSQL search_path
4. **Event-Driven**: Dual delivery system (EventEmitter2 + Redis Streams) for events
5. **Agent Decisions**: AI agent reasoning, tool execution, and decision logging
6. **Claims Processing**: Complete claim creation and status management workflow
7. **Evidence Upload**: File upload, validation, embedding generation, and deduplication
8. **Authentication**: Keycloak SSO integration with JWT token verification
9. **WebSocket**: Real-time communication for conversations and admin monitoring
10. **Database Schema**: Complete ERD showing all tables and relationships

All diagrams follow Mermaid syntax guidelines and can be rendered in Markdown viewers that support Mermaid diagrams.
