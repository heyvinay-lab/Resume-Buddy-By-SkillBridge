from pathlib import Path
from collections import Counter, defaultdict
from datetime import datetime
import argparse
import json
import os
import subprocess

parser = argparse.ArgumentParser(
    description="Complete Project Structure Analyzer"
)

parser.add_argument(
    "path",
    nargs="?",
    default=".",
    help="Project root directory"
)

args = parser.parse_args()

ROOT = Path(args.path).resolve()
OUTPUT = ROOT / "project-audit"

if not ROOT.is_dir():
    raise SystemExit("Invalid project directory")

OUTPUT.mkdir(exist_ok=True)

IGNORE_DIRS = {
    "node_modules",
    ".next",
    ".git",
    ".turbo",
    ".cache",
    ".venv",
    "venv",
    "__pycache__",
    "dist",
    "build",
    "out",
    "coverage",
    ".idea",
    ".pytest_cache",
    ".mypy_cache",
    "playwright-report",
    "test-results",
    "project-audit",
    ".firebase",
    ".gradle",
    "target"
}

IGNORE_FILES = {
    ".env",
    ".env.local",
    ".env.production",
    ".env.development",
    ".env.test",
    ".npmrc",
    ".pypirc",
    "credentials.json",
    "serviceaccount.json",
    "firebase-adminsdk.json",
    "id_rsa",
    "id_ed25519",
    "project_analyzer.py"
}

SENSITIVE_EXTENSIONS = {
    ".pem",
    ".key",
    ".p12",
    ".pfx",
    ".jks",
    ".keystore"
}

CODE_EXTENSIONS = {
    ".js", ".jsx", ".ts", ".tsx",
    ".mjs", ".cjs", ".mts", ".cts",
    ".py", ".java", ".kt", ".go",
    ".html", ".css", ".scss", ".sass",
    ".sql", ".graphql", ".prisma",
    ".rs", ".vue", ".svelte",
    ".sh", ".ps1", ".php"
}

CONFIG_EXTENSIONS = {
    ".json", ".yaml", ".yml",
    ".toml", ".xml", ".ini"
}

all_files = []
tree_lines = [ROOT.name + "/"]

extension_count = Counter()
extension_lines = Counter()
filename_map = defaultdict(list)
folder_stats = defaultdict(
    lambda: {"files": 0, "bytes": 0, "lines": 0}
)

categories = {
    "Next.js Pages": [],
    "API Routes": [],
    "Layouts": [],
    "Components": [],
    "Hooks": [],
    "Services": [],
    "Utilities": [],
    "Database": [],
    "Migrations": [],
    "Authentication": [],
    "AI and LLM": [],
    "ATS and Matching": [],
    "PDF and Export": [],
    "Styling": [],
    "Testing": [],
    "Documentation": [],
    "Configuration": [],
    "Agent Instructions": [],
    "CI and Deployment": [],
    "Static Assets": []
}

errors = []


def should_ignore(path):
    name = path.name.lower()

    if name in IGNORE_DIRS or name in IGNORE_FILES:
        return True

    if name.startswith(".env"):
        return True

    if path.suffix.lower() in SENSITIVE_EXTENSIONS:
        return True

    sensitive_patterns = [
        "firebase-adminsdk",
        "service-account",
        "serviceaccountkey",
        "private_key",
        "private-key",
        "credentials.json"
    ]

    return any(pattern in name for pattern in sensitive_patterns)


def format_size(size):
    size = float(size)

    for unit in ["B", "KB", "MB", "GB", "TB"]:
        if size < 1024:
            return f"{size:.2f} {unit}"
        size /= 1024

    return f"{size:.2f} PB"


def count_lines(path):
    if path.suffix.lower() not in CODE_EXTENSIONS:
        return 0

    try:
        with path.open(
            "r",
            encoding="utf-8",
            errors="replace"
        ) as file:
            return sum(1 for _ in file)
    except OSError as error:
        errors.append(f"{path.name}: {error}")
        return 0


def categorize(relative_path):
    value = relative_path.lower()
    name = Path(value).name
    parts = Path(value).parts
    extension = Path(value).suffix

    def add(category):
        categories[category].append(relative_path)

    if name in {
        "page.tsx", "page.jsx",
        "page.js", "page.ts"
    }:
        add("Next.js Pages")

    if name in {
        "route.ts", "route.js"
    } or "pages/api/" in value:
        add("API Routes")

    if name.startswith("layout."):
        add("Layouts")

    if "components" in parts or "component" in parts:
        add("Components")

    if "hooks" in parts or (
        name.startswith("use")
        and extension in {".ts", ".tsx", ".js", ".jsx"}
    ):
        add("Hooks")

    if "services" in parts or "service" in parts:
        add("Services")

    if any(item in parts for item in [
        "utils", "helpers", "lib", "utilities"
    ]):
        add("Utilities")

    if any(item in parts for item in [
        "database", "db", "supabase", "prisma"
    ]) or extension in {".sql", ".prisma"}:
        add("Database")

    if "migrations" in parts:
        add("Migrations")

    if any(word in value for word in [
        "auth", "firebase", "login",
        "sign-in", "session", "password"
    ]):
        add("Authentication")

    if "ai" in parts or any(word in value for word in [
        "gemini", "groq", "llm", "prompt",
        "tailor", "openai", "generation",
        "ai-", "ai.", "assist"
    ]):
        add("AI and LLM")

    if any(word in value for word in [
        "ats-", "ats.", "scoring", "matcher",
        "matching", "eligibility", "analysis-engine",
        "jobintelligence", "evidence"
    ]) or "ats" in parts:
        add("ATS and Matching")

    if any(word in value for word in [
        "pdf", "export", "docx", "print",
        "pagination", "auto-fit", "autofit"
    ]):
        add("PDF and Export")

    if extension in {".css", ".scss", ".sass"}:
        add("Styling")

    if any(item in parts for item in [
        "test", "tests", "qa", "__tests__", "e2e"
    ]) or any(word in name for word in [
        ".test.", ".spec.", "vitest", "playwright"
    ]):
        add("Testing")

    if extension in {".md", ".mdx", ".rst"}:
        add("Documentation")

    if extension in CONFIG_EXTENSIONS or "config" in name:
        add("Configuration")

    if name in {
        "agents.md", "gemini.md",
        "claude.md", "skill.md"
    } or any(item in parts for item in [
        ".agents", ".agent", ".codex",
        ".gemini", ".cursor", ".antigravity"
    ]):
        add("Agent Instructions")

    if any(item in parts for item in [
        ".github", ".gitlab", "workflows"
    ]) or name in {
        "dockerfile", "vercel.json",
        "docker-compose.yml", "netlify.toml"
    }:
        add("CI and Deployment")

    if extension in {
        ".png", ".jpg", ".jpeg", ".webp", ".svg",
        ".gif", ".avif", ".woff", ".woff2", ".ttf",
        ".ico", ".mp4", ".webm"
    }:
        add("Static Assets")


def scan_directory(directory, prefix=""):
    try:
        entries = [
            item for item in directory.iterdir()
            if not should_ignore(item)
            and not item.is_symlink()
        ]

        entries.sort(
            key=lambda item: (
                not item.is_dir(),
                item.name.lower()
            )
        )

    except OSError as error:
        errors.append(str(error))
        return

    for index, item in enumerate(entries):
        last = index == len(entries) - 1

        connector = "└── " if last else "├── "
        next_prefix = prefix + ("    " if last else "│   ")

        relative = item.relative_to(ROOT).as_posix()

        try:
            if item.is_dir():
                tree_lines.append(
                    f"{prefix}{connector}{item.name}/"
                )

                scan_directory(item, next_prefix)

            elif item.is_file():
                size = item.stat().st_size
                lines = count_lines(item)

                extension = item.suffix.lower() or "[none]"

                extension_count[extension] += 1
                extension_lines[extension] += lines

                filename_map[item.name.lower()].append(relative)

                top_folder = (
                    relative.split("/")[0]
                    if "/" in relative else "[root]"
                )

                folder_stats[top_folder]["files"] += 1
                folder_stats[top_folder]["bytes"] += size
                folder_stats[top_folder]["lines"] += lines

                all_files.append({
                    "path": relative,
                    "extension": extension,
                    "size_bytes": size,
                    "lines": lines
                })

                suffix = f" ({format_size(size)}"

                if lines:
                    suffix += f", {lines} lines"

                suffix += ")"

                tree_lines.append(
                    f"{prefix}{connector}{item.name}{suffix}"
                )

                categorize(relative)

        except OSError as error:
            errors.append(f"{relative}: {error}")


def git_command(*arguments):
    try:
        result = subprocess.run(
            ["git", *arguments],
            cwd=ROOT,
            capture_output=True,
            text=True,
            timeout=15,
            check=False
        )

        if result.returncode == 0:
            return result.stdout.strip()

    except (OSError, subprocess.TimeoutExpired):
        pass

    return "Unavailable"


def get_dependencies():
    package_file = ROOT / "package.json"

    if not package_file.exists():
        return {}

    try:
        package = json.loads(
            package_file.read_text(encoding="utf-8")
        )

        return {
            "name": package.get("name"),
            "version": package.get("version"),
            "packageManager": package.get("packageManager"),
            "dependencies": package.get("dependencies", {}),
            "devDependencies": package.get("devDependencies", {}),
            "scriptNames": sorted(package.get("scripts", {}).keys())
        }

    except (OSError, json.JSONDecodeError) as error:
        errors.append(f"package.json: {error}")
        return {}


def write_text(filename, content):
    (OUTPUT / filename).write_text(
        content,
        encoding="utf-8"
    )


def write_json(filename, content):
    write_text(
        filename,
        json.dumps(content, indent=2, ensure_ascii=False)
    )


print("Scanning project...")

scan_directory(ROOT)

total_size = sum(item["size_bytes"] for item in all_files)
total_lines = sum(item["lines"] for item in all_files)

dependencies = get_dependencies()

git_info = {
    "branch": git_command("branch", "--show-current"),
    "commit": git_command("rev-parse", "--short", "HEAD"),
    "working_tree_summary": git_command(
        "diff", "--shortstat", "HEAD"
    ),
    "staged_summary": git_command(
        "diff", "--cached", "--shortstat"
    )
}

duplicate_names = {
    name: paths
    for name, paths in filename_map.items()
    if len(paths) > 1
}

largest_files = sorted(
    all_files,
    key=lambda item: item["size_bytes"],
    reverse=True
)[:30]

largest_code_files = sorted(
    [item for item in all_files if item["lines"] > 0],
    key=lambda item: item["lines"],
    reverse=True
)[:30]

timestamp = datetime.now().isoformat(timespec="seconds")

summary = {
    "project": ROOT.name,
    "generated_at": timestamp,
    "total_files": len(all_files),
    "total_size": format_size(total_size),
    "total_code_lines": total_lines,
    "git": git_info,
    "extensions": dict(extension_count.most_common()),
    "lines_by_extension": dict(extension_lines.most_common()),
    "folders": dict(folder_stats),
    "category_counts": {
        key: len(value)
        for key, value in categories.items()
    },
    "scan_errors": errors
}

report = [
    f"# {ROOT.name} — Project Structure Report",
    "",
    f"Generated: {timestamp}",
    "",
    "## Project Overview",
    "",
    f"- Total files: {len(all_files):,}",
    f"- Total size: {format_size(total_size)}",
    f"- Total source lines: {total_lines:,}",
    f"- Git branch: {git_info['branch']}",
    f"- Git commit: {git_info['commit']}",
    f"- Working tree: {git_info['working_tree_summary'] or 'No tracked changes'}",
    f"- Scan errors: {len(errors)}",
    "",
    "## Folder Statistics",
    "",
    "| Folder | Files | Size | Source lines |",
    "|---|---:|---:|---:|"
]

for name, stats in sorted(folder_stats.items()):
    report.append(
        f"| {name} | {stats['files']} | "
        f"{format_size(stats['bytes'])} | {stats['lines']} |"
    )

report.extend([
    "",
    "## File Types",
    "",
    "| Extension | Files | Lines |",
    "|---|---:|---:|"
])

for extension, count in extension_count.most_common():
    report.append(
        f"| {extension} | {count} | "
        f"{extension_lines[extension]} |"
    )

report.extend([
    "",
    "## Largest Source Files",
    "",
    "| File | Lines |",
    "|---|---:|"
])

for item in largest_code_files:
    report.append(
        f"| `{item['path']}` | {item['lines']} |"
    )

report.extend([
    "",
    "## Dependencies",
    ""
])

for group in ["dependencies", "devDependencies"]:
    report.append(f"### {group}")
    report.append("")

    for name, version in sorted(
        dependencies.get(group, {}).items()
    ):
        report.append(f"- {name}: {version}")

    report.append("")

report.extend(["## Available Script Names", ""])

for name in dependencies.get("scriptNames", []):
    report.append(f"- `{name}`")

for category, files in categories.items():
    report.extend([
        "",
        f"## {category} ({len(files)})",
        ""
    ])

    for file in sorted(files):
        report.append(f"- `{file}`")

report.extend([
    "",
    "## Repeated Filenames",
    "",
    "Repeated filenames do not necessarily mean duplicate code.",
    ""
])

for name, paths in sorted(duplicate_names.items()):
    report.append(f"### {name}")

    for path in paths:
        report.append(f"- `{path}`")

report.extend([
    "",
    "## Complete Project Tree",
    "",
    "```text",
    *tree_lines,
    "```"
])

if errors:
    report.extend([
        "",
        "## Scan Errors",
        ""
    ])

    report.extend(f"- {error}" for error in errors)

write_text("01-PROJECT-TREE.txt", "\n".join(tree_lines))
write_text("02-PROJECT-REPORT.md", "\n".join(report))

write_json("03-PROJECT-SUMMARY.json", summary)
write_json("04-FILE-INVENTORY.json", all_files)
write_json("05-MODULE-MAP.json", categories)
write_json("06-DEPENDENCIES.json", dependencies)
write_json("07-REPEATED-FILENAMES.json", duplicate_names)
write_json("08-LARGEST-FILES.json", largest_files)

print("\n" + "=" * 50)
print("PROJECT ANALYSIS COMPLETE")
print("=" * 50)
print(f"Project       : {ROOT.name}")
print(f"Files         : {len(all_files):,}")
print(f"Source lines  : {total_lines:,}")
print(f"Project size  : {format_size(total_size)}")
print(f"Scan errors   : {len(errors)}")
print(f"Reports       : {OUTPUT}")
print("=" * 50)