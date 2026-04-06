#!/bin/bash
# Install semgrep for local development
# Usage: bash scripts/install-semgrep.sh

set -e

if command -v semgrep &> /dev/null; then
    echo "✓ semgrep is already installed"
    semgrep --version
    exit 0
fi

echo "Installing semgrep..."

# Try pip3 first (most common)
if command -v pip3 &> /dev/null; then
    echo "Using pip3..."
    pip3 install --user semgrep
    export PATH="$HOME/.local/bin:$PATH"
    if command -v semgrep &> /dev/null; then
        echo "✓ semgrep installed successfully via pip3"
        semgrep --version
        exit 0
    fi
fi

# Try brew (macOS)
if command -v brew &> /dev/null; then
    echo "Using brew..."
    brew install semgrep
    if command -v semgrep &> /dev/null; then
        echo "✓ semgrep installed successfully via brew"
        semgrep --version
        exit 0
    fi
fi

# Fallback: Docker instructions
echo "⚠ Could not install semgrep automatically."
echo ""
echo "Please install semgrep manually:"
echo "  - pip3 install semgrep"
echo "  - brew install semgrep"
echo ""
echo "Or use Docker (no install needed):"
echo "  docker run --rm -v \"\${PWD}:/src\" returntocorp/semgrep --config .semgrep.yml /src"
exit 1
