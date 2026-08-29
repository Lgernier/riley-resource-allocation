"""
Generate a large mock employee CSV for RILEY (1000+ people, unique skill profiles).

Usage:
    python scripts/generate_mock_employees.py
    python scripts/generate_mock_employees.py --count 1500 --output ../data/mock_employees_1500.csv
"""

from __future__ import annotations

import argparse
import csv
import random
from pathlib import Path

DEFAULT_COUNT = 1200

TEAMS = ["SEO", "SEM", "Paid Social", "Data/Analysis", "Engineering", "Design", "Pool"]

TEAM_ROLES = {
    "SEO": [
        "SEO Specialist", "Technical SEO Analyst", "Content SEO Strategist",
        "SEO Manager", "Link Building Specialist", "Local SEO Consultant",
    ],
    "SEM": [
        "SEM Manager", "PPC Specialist", "Paid Search Analyst",
        "Google Ads Strategist", "Performance Marketing Lead", "Bid Management Analyst",
    ],
    "Paid Social": [
        "Social Media Manager", "Paid Social Strategist", "Influencer Marketing Lead",
        "Community Manager", "Social Ads Analyst", "Creative Performance Specialist",
    ],
    "Data/Analysis": [
        "Data Analyst", "Marketing Analyst", "Business Intelligence Analyst",
        "Data Scientist", "Analytics Engineer", "Insights Consultant",
    ],
    "Engineering": [
        "Frontend Developer", "Backend Developer", "Full Stack Engineer",
        "DevOps Engineer", "QA Engineer", "Platform Engineer", "Mobile Developer",
    ],
    "Design": [
        "UI/UX Designer", "Product Designer", "Visual Designer",
        "Motion Designer", "Design Systems Lead", "Brand Designer",
    ],
    "Pool": [
        "Project Manager", "Account Manager", "Operations Coordinator",
        "Resource Planner", "Client Success Manager", "Program Coordinator",
    ],
}

TEAM_CORE_SKILLS = {
    "SEO": [
        "Technical SEO", "On-Page SEO", "Keyword Research", "Content Strategy",
        "Google Search Console", "Schema Markup", "Site Audits", "Link Building",
    ],
    "SEM": [
        "Google Ads", "Microsoft Ads", "PPC", "Campaign Management",
        "Bid Strategy", "Quality Score Optimization", "Shopping Campaigns", "Remarketing",
    ],
    "Paid Social": [
        "Facebook Ads", "Instagram Ads", "TikTok Ads", "LinkedIn Ads",
        "Social Analytics", "Creative Testing", "Audience Targeting", "UGC Strategy",
    ],
    "Data/Analysis": [
        "SQL", "Python", "Tableau", "Power BI", "Data Visualization",
        "Statistical Analysis", "ETL", "Dashboard Design", "Excel Modeling",
    ],
    "Engineering": [
        "JavaScript", "TypeScript", "React", "Node.js", "Python", "REST APIs",
        "Docker", "CI/CD", "PostgreSQL", "AWS", "Unit Testing", "GraphQL",
    ],
    "Design": [
        "Figma", "Adobe XD", "Prototyping", "User Research", "Wireframing",
        "Design Systems", "Visual Design", "Interaction Design", "Accessibility",
    ],
    "Pool": [
        "Agile", "Scrum", "Stakeholder Management", "Resource Planning",
        "Client Communication", "Risk Management", "JIRA", "Cross-Functional Leadership",
    ],
}

# Large vocabulary for combinatorial unique signature skills (1200+ distinct strings)
SIGNATURE_PREFIXES = [
    "Applied", "Advanced", "Strategic", "Operational", "Cross-Channel", "Integrated",
    "Predictive", "Automated", "Scalable", "Enterprise", "Regional", "Global",
    "Conversion-Focused", "Audience-Centric", "Data-Driven", "Creative", "Technical",
]

SIGNATURE_DOMAINS = [
    "Attribution Modeling", "Funnel Optimization", "Lifecycle Marketing", "Retention Analysis",
    "Cohort Reporting", "Media Mix Modeling", "Incrementality Testing", "Tag Governance",
    "Consent Management", "Landing Page Experimentation", "Creative Personalization",
    "Workflow Automation", "Capacity Forecasting", "Skills Mapping", "Talent Benchmarking",
    "Competitive Intelligence", "Market Sizing", "Pricing Analytics", "Churn Prediction",
    "Lead Scoring", "Content Taxonomy", "Semantic Search", "Entity SEO", "Core Web Vitals",
    "Server-Side Tracking", "API Integration", "Data Quality", "Pipeline Monitoring",
    "Feature Flagging", "Release Management", "Accessibility Auditing", "Design QA",
]

SIGNATURE_SUFFIXES = [
    "Fundamentals", "Practitioner Track", "Specialist Path", "Leadership Lens",
    "Playbook", "Framework", "Toolkit", "Method", "Standards", "Governance",
]

FIRST_NAMES = [
    "Alice", "Bob", "Carol", "David", "Emily", "Frank", "Grace", "Henry", "Isabel", "Jack",
    "Karen", "Liam", "Maria", "Nathan", "Olivia", "Paul", "Quinn", "Rachel", "Sam", "Tara",
    "Uma", "Victor", "Wendy", "Xavier", "Yara", "Zoe", "Aaron", "Bella", "Caleb", "Diana",
    "Ethan", "Fiona", "Gavin", "Hannah", "Ivan", "Jasmine", "Kyle", "Luna", "Mason", "Nina",
    "Owen", "Priya", "Raj", "Sofia", "Tyler", "Vera", "Will", "Xena", "Yusuf", "Zara",
    "Amir", "Brianna", "Carlos", "Deepa", "Elena", "Felix", "Gita", "Hugo", "Ingrid", "Jonas",
]

LAST_NAMES = [
    "Johnson", "Smith", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Rodriguez", "Martinez",
    "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin",
    "Lee", "Perez", "Thompson", "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson",
    "Walker", "Young", "Allen", "King", "Wright", "Scott", "Torres", "Nguyen", "Hill", "Flores",
    "Green", "Adams", "Nelson", "Baker", "Hall", "Rivera", "Campbell", "Mitchell", "Carter", "Roberts",
    "Chen", "Kim", "Patel", "Singh", "O'Brien", "Murphy", "Santos", "Khan", "Ahmed", "Cohen",
]


def build_unique_signature_skills(count: int, rng: random.Random) -> list[str]:
    """Generate `count` unique signature skill names."""
    skills: list[str] = []
    seen: set[str] = set()
    idx = 0
    while len(skills) < count:
        prefix = SIGNATURE_PREFIXES[idx % len(SIGNATURE_PREFIXES)]
        domain = SIGNATURE_DOMAINS[(idx // len(SIGNATURE_PREFIXES)) % len(SIGNATURE_DOMAINS)]
        suffix = SIGNATURE_SUFFIXES[(idx // (len(SIGNATURE_PREFIXES) * len(SIGNATURE_DOMAINS))) % len(SIGNATURE_SUFFIXES)]
        variant = idx // (len(SIGNATURE_PREFIXES) * len(SIGNATURE_DOMAINS) * len(SIGNATURE_SUFFIXES))
        skill = f"{prefix} {domain}" if variant == 0 else f"{prefix} {domain} — {suffix} {variant}"
        idx += 1
        if skill in seen:
            skill = f"{skill} (Track {len(seen) + 1})"
        if skill not in seen:
            seen.add(skill)
            skills.append(skill)
    rng.shuffle(skills)
    return skills


def pick_core_skills(team: str, rng: random.Random, count: int = 3) -> list[str]:
    pool = TEAM_CORE_SKILLS[team]
    return rng.sample(pool, k=min(count, len(pool)))


def slug_email(first: str, last: str, employee_id: str) -> str:
    base = f"{first}.{last}".lower().replace("'", "")
    return f"{base}.{employee_id.lower()}@riley-mock.agency"


def generate_employees(count: int, seed: int = 42) -> list[dict]:
    rng = random.Random(seed)
    signatures = build_unique_signature_skills(count, rng)

    rows: list[dict] = []
    used_names: set[str] = set()

    for i in range(1, count + 1):
        employee_id = f"E{i:04d}"
        team = TEAMS[i % len(TEAMS)] if i % 11 != 0 else "Pool"
        role = rng.choice(TEAM_ROLES[team])

        for _ in range(20):
            first = rng.choice(FIRST_NAMES)
            last = rng.choice(LAST_NAMES)
            full_name = f"{first} {last}"
            if full_name not in used_names:
                used_names.add(full_name)
                break
        else:
            full_name = f"{first} {last} {employee_id}"

        core = pick_core_skills(team, rng, count=3)
        signature = signatures[i - 1]
        extra = rng.choice(TEAM_CORE_SKILLS[team])
        while extra in core:
            extra = rng.choice(TEAM_CORE_SKILLS[team])

        skill_tags = core + [extra, signature]
        rng.shuffle(skill_tags)

        capacity = 40 if team != "Pool" else rng.choice([32, 36, 40])
        utilization = rng.uniform(0.45, 0.98) if team != "Pool" else rng.uniform(0.0, 0.55)
        allocated = int(round(capacity * utilization))

        rows.append({
            "employee_id": employee_id,
            "employee_name": full_name,
            "role": role,
            "team": team,
            "skill_tags": ";".join(skill_tags),
            "capacity_hours_per_week": capacity,
            "allocated_hours": allocated,
            "email": slug_email(first, last, employee_id),
        })

    return rows


def write_csv(rows: list[dict], output_path: Path) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "employee_id", "employee_name", "role", "team", "skill_tags",
        "capacity_hours_per_week", "allocated_hours", "email",
    ]
    with output_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate mock RILEY employee CSV")
    parser.add_argument("--count", type=int, default=DEFAULT_COUNT, help="Number of employees (default: 1200)")
    parser.add_argument("--seed", type=int, default=42, help="Random seed")
    parser.add_argument(
        "--output",
        type=Path,
        default=None,
        help="Output CSV path (default: Backend/data/mock_employees_<count>.csv)",
    )
    args = parser.parse_args()

    if args.count < 1000:
        parser.error("Use at least 1000 employees for the extensive database.")

    script_dir = Path(__file__).resolve().parent
    backend_dir = script_dir.parent
    repo_frontend_public = backend_dir.parent / "Frontend" / "public"

    output = args.output or (backend_dir / "data" / f"mock_employees_{args.count}.csv")
    rows = generate_employees(args.count, seed=args.seed)
    write_csv(rows, output)

    public_copy = repo_frontend_public / f"mock_employees_{args.count}.csv"
    write_csv(rows, public_copy)

    unique_signatures = {r["skill_tags"].split(";")[-1] for r in rows}
    print(f"Generated {len(rows)} employees -> {output}")
    print(f"Copied to {public_copy}")
    print(f"Unique signature skills: {len(unique_signatures)}")
    print(f"Teams: {', '.join(TEAMS)}")


if __name__ == "__main__":
    main()
