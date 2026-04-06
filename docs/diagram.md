# Phenix MVP — SOPHIE & OLIVIA Diagrams (Draft)

Below are **first‑pass diagrams** based on your notes. We’ll refine after your answers to the questions I posted in chat.

---

## 1) User Interaction Flow (SOPHIE ↔ OLIVIA)

````mermaid
flowchart TD
    A["Claim Link (tokenized)<br>/chat?claim=ID&token=..."] --> B["SOPHIE: Greet + Verify Claim"]
    B --> C{"Exact match on Claim ID?"}
    C -->|Yes| D["VERIFIED"]
    C -->|No| F["Retry or escalate to OLIVIA"]

    D --> G["Show insurer-provided item list<br>(1× Jewelry item, editing disabled)"]

    subgraph "Evidence Upload & Simple Validation Loop"
        direction LR
        G --> J["User uploads photo(s)"]
        J --> K["POST /evidence/upload<br>{claim_id, item_id, file_url, file_type=image}"]
        K --> L["SOPHIE Tool: Read/inspect image<br>(Gemini Vision)"]
        L --> M{"Usable evidence?"}
        M -->|Yes| N["Mark item evidence RECEIVED"]
        M -->|No| O["Ask for clearer or additional photo"]
        O --> J
        N --> Q{"At least 1 photo present?"}
        Q -->|Yes| R["READY_FOR_REVIEW"]
        Q -->|No| S["INCOMPLETE"]
    end

    R --> T["OLIVIA Review"]
    S --> T
    T --> U["Tabs: Overview / Evidence / Summary / Audit / Actions"]
    U --> V{"Admin Decision"}
    V -->|Submit| W["Forward to Insurer"]
    V -->|Needs Follow-up| X["Send templated email"]
    V -->|Nudge SOPHIE| Y["Admin→Agent Context Message"]
    Y --> T

    R --> Z["End-call Event → Summary Agent"]
    S --> Z
    Z --> PG["Store summary + RDB audit<br>in Postgres"]
```mermaid

````

---

## 2) System Architecture (MVP‑first)

```mermaid
flowchart LR
    subgraph FE["Frontends"]
        SOP["SOPHIE Web/Voice (Claimant)<br>11Labs Voice Agent"]
        OLI["OLIVIA Admin Portal"]
    end

    subgraph API["API Layer"]
        GW["FastAPI/NestJS Gateway<br>JWT + Refresh + Link Tokens<br>Rate Limiting, Error Handling"]
    end

    subgraph AGT["Agent Engine"]
        SA["SOPHIE Orchestrator<br>Tool Routing & Context Handling"]
        IMT["Image Read Tool (Gemini Vision)"]
        SUM["Summary Generator (Gemini)<br>Triggered on End-Call"]
    end

    subgraph DATA["Data Layer"]
        PG["Postgres<br>claims, items, evidence, sessions,<br>summaries, rdb_audit"]
        GCS["GCS Bucket<br>/claims/{id}/evidence/*"]
        LOG["Cloud Logging"]
    end

    subgraph BUS["Eventing / Queue"]
        PS["Pub/Sub (?)"]
    end

    subgraph EXT["Integrations"]
        RES["Resend Email Service"]
        LLM["Gemini Models"]
    end

    %% Connections
    SOP -->|Token link| GW
    OLI --> GW

    GW --> PG
    GW --> SA
    SA --> IMT
    SA --> LLM
    SA --> PG

    GW -->|Signed URL| GCS
    SOP -->|Upload Evidence| GCS
    SA --> LOG

    SOP -->|End-Call Event| SUM --> PG

    OLI -->|Nudge / Context Message| GW --> SA

    GW -.-> RES

```

---

### Notes

- **Verification**: exact-match on **Claim ID** only (no address/name).
- **Items**: single insurer-provided **jewelry** item, **editing disabled**; claimant only uploads evidence.
- **Evidence**: at least **one photo** required to proceed; multiple allowed; no PDS enforcement for MVP.
- **Validation**: **no separate validation service**. SOPHIE calls its **own image-read tool** (Gemini Vision) and decides if evidence is usable.
- **Summaries**: generated on **11Labs end-call event** and stored in Postgres (**summaries** + **rdb_audit** tables as Rich Data Blocks).
- **Admin Live Monitor**: supports **admin→agent context nudges**; OLIVIA can submit, request follow-up, or nudge SOPHIE.
- **Auth**: Admin email+password with **JWT + refresh**; claimant link tokens; **no link expiry** for MVP.
- **Tenancy**: existing backend segregation (tariff-based); keep tables tagged with **insurer_id**.
- **Queue/Events**: use **Pub/Sub?** (placeholder) for future eventing; not required for core MVP path.
- **Storage**: **GCS** for evidence; no PII redaction yet.
- **LLM/Voice**: **Gemini** for LLM + vision; **11Labs** for voice; **Resend** for emails.
- **States**: PENDING_CONTACT → VERIFIED → AWAITING_EVIDENCE → READY_FOR_REVIEW/INCOMPLETE → SUBMITTED.

```

```
