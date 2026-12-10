"""Finding model and collection."""
from dataclasses import asdict, dataclass, field
import time

SEVERITIES = ["critical", "high", "medium", "low", "info"]
SEV_RANK = {s: i for i, s in enumerate(SEVERITIES)}


@dataclass
class Finding:
    module: str
    severity: str
    title: str
    detail: str = ""
    evidence: str = ""
    tool: str = None
    check_id: str = ""
    target: str = ""
    timestamp: float = field(default_factory=time.time)

    def key(self):
        return (self.module, self.check_id or self.title, self.tool, self.target)

    def to_dict(self):
        return asdict(self)


class FindingStore:
    def __init__(self):
        self.items = []
        self._keys = set()

    def add(self, finding):
        if finding.key() in self._keys:
            return False
        self._keys.add(finding.key())
        self.items.append(finding)
        return True

    def extend(self, findings):
        return sum(1 for f in findings if self.add(f))

    def sorted(self, min_severity="info"):
        limit = SEV_RANK.get(min_severity, 4)
        return sorted((f for f in self.items if SEV_RANK.get(f.severity, 4) <= limit),
                      key=lambda f: (SEV_RANK.get(f.severity, 4), f.module, f.tool or ""))

    def counts(self):
        out = {s: 0 for s in SEVERITIES}
        for f in self.items:
            out[f.severity] = out.get(f.severity, 0) + 1
        return out

    def worst(self):
        return min((SEV_RANK.get(f.severity, 4) for f in self.items), default=None)

    def clear(self):
        self.items.clear()
        self._keys.clear()

    def __len__(self):
        return len(self.items)
