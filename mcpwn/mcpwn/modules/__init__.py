"""Module registry."""
from .agent import RogueServerModule, AgentLogAnalysisModule
from .claude_agent import ClaudeHijackModule
from .fuzz import FuzzToolInputs
from .injection import ToolPoisoningModule, OutputInjectionModule
from .permissions import PermissionsAudit
from .protocol import ProtocolConformance
from .recon import EnumerateModule
from .scan import FullScan
from .secrets import SecretsAudit

ALL = [
    EnumerateModule, ProtocolConformance, FuzzToolInputs, ToolPoisoningModule, OutputInjectionModule,
    PermissionsAudit, SecretsAudit, ClaudeHijackModule, RogueServerModule, AgentLogAnalysisModule, FullScan,
]
REGISTRY = {m.name: m for m in ALL}

# Modules run by `scan/full` and `mcpwn scan`, in order.
SCAN_ORDER = ["recon/enumerate", "protocol/conformance", "injection/tool_poisoning", "audit/permissions",
              "audit/secrets", "injection/tool_output", "fuzz/tool_inputs"]


def get(name):
    name = name.strip().strip("/")
    if name in REGISTRY:
        return REGISTRY[name]
    matches = [m for n, m in REGISTRY.items() if n.endswith("/" + name) or n.split("/")[-1] == name]
    return matches[0] if len(matches) == 1 else None
