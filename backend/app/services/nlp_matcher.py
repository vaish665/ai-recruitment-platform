import re
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

SKILL_TAXONOMY: dict[str, list[str]] = {
    "Languages": [
        "Python", "Java", "JavaScript", "TypeScript", "C++", "C#", "Go", "Rust",
        "PHP", "Ruby", "Kotlin", "Swift", "SQL", "R", "Scala", "Bash",
    ],
    "Frontend": [
        "React", "Next.js", "Vue", "Angular", "Tailwind CSS", "HTML", "CSS",
        "Redux", "Vite", "Webpack", "Bootstrap", "Responsive Design", "Accessibility",
    ],
    "Backend": [
        "FastAPI", "Django", "Flask", "Node.js", "Express", "Spring Boot",
        "REST API", "GraphQL", "Microservices", "gRPC", "WebSockets", "Celery",
    ],
    "Data & AI/ML": [
        "Machine Learning", "Deep Learning", "NLP", "spaCy", "PyTorch", "TensorFlow",
        "Scikit-learn", "Pandas", "NumPy", "Transformers", "Hugging Face", "LLM",
        "RAG", "Data Science", "Data Analysis", "Computer Vision", "OpenCV", "Power BI", "Tableau",
    ],
    "Database": [
        "PostgreSQL", "MySQL", "MongoDB", "Redis", "SQLite", "SQLAlchemy",
        "Elasticsearch", "Firebase", "Supabase", "Oracle",
    ],
    "Cloud & DevOps": [
        "AWS", "Azure", "GCP", "Docker", "Kubernetes", "Terraform", "CI/CD",
        "GitHub Actions", "Jenkins", "Linux", "Nginx", "Git", "GitHub", "Netlify", "Vercel",
    ],
    "Design & Product": [
        "Figma", "UI/UX", "Wireframing", "Prototyping", "Design Systems", "Agile", "Scrum", "Jira",
    ],
    "Testing & Security": [
        "Pytest", "Jest", "Cypress", "Selenium", "Unit Testing", "JWT", "OAuth", "OWASP",
    ],
}

FLAT_SKILLS: list[tuple[str, str]] = [
    (skill, cat) for cat, items in SKILL_TAXONOMY.items() for skill in items
]


def _contains_skill(text_lower: str, skill: str) -> bool:
    s_lower = skill.lower()
    if any(ch in s_lower for ch in (".", "+", "#", "/", "-")):
        return s_lower in text_lower
    pattern = r"(?<![a-z0-9])" + re.escape(s_lower) + r"(?![a-z0-9])"
    return bool(re.search(pattern, text_lower))


def extract_skills_with_categories(text: str) -> list[dict]:
    if not text:
        return []
    text_lower = text.lower()
    found = []
    seen = set()
    for skill, category in FLAT_SKILLS:
        if skill.lower() in seen:
            continue
        if _contains_skill(text_lower, skill):
            seen.add(skill.lower())
            found.append({
                "skill_name": skill,
                "category": category,
                "confidence": 0.92,
                "source": "nlp",
            })
    return found


def extract_skills_from_text(text: str) -> list[str]:
    return [item["skill_name"] for item in extract_skills_with_categories(text)]


def extract_education(text: str) -> list[str]:
    if not text:
        return []
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    edu_keywords = re.compile(
        r"\b(b\.?tech|b\.?e\.?|b\.?sc|bachelor|m\.?tech|m\.?s\.?|m\.?sc|master|mba|ph\.?d|diploma|university|institute|college|cgpa|gpa)\b",
        re.I,
    )
    matches = [ln[:180] for ln in lines if edu_keywords.search(ln)]
    return matches[:6]


def extract_experience(text: str) -> dict:
    if not text:
        return {"estimated_years": 0, "highlights": []}
    year_hits = re.findall(r"(\d{1,2})\+?\s*(?:years?|yrs?)\b", text, re.I)
    estimated_years = max((min(30, int(y)) for y in year_hits), default=0)

    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    exp_keywords = re.compile(
        r"\b(intern|engineer|developer|analyst|scientist|designer|manager|lead|built|developed|implemented|reduced|improved|designed|deployed)\b",
        re.I,
    )
    highlights = [ln[:200] for ln in lines if exp_keywords.search(ln)][:8]
    return {"estimated_years": estimated_years, "highlights": highlights}


def analyze_resume_against_jd(resume_text: str, jd_text: str, required_skills: list[str] | None = None) -> dict:
    extracted = extract_skills_with_categories(resume_text)
    resume_skills = [e["skill_name"] for e in extracted]
    resume_skills_lower = {s.lower() for s in resume_skills}

    target_skills = list(required_skills or [])
    if not target_skills and jd_text:
        target_skills = extract_skills_from_text(jd_text)

    matched_skills = [s for s in target_skills if s.lower() in resume_skills_lower]
    missing_skills = [s for s in target_skills if s.lower() not in resume_skills_lower]

    skill_score = (len(matched_skills) / len(target_skills) * 100.0) if target_skills else 60.0

    # TF-IDF cosine similarity between resume and JD
    tfidf_score = 0.0
    if resume_text.strip() and jd_text.strip():
        try:
            vec = TfidfVectorizer(stop_words="english", max_features=400)
            matrix = vec.fit_transform([resume_text, jd_text])
            tfidf_score = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0]) * 100.0
            # Rescale modestly since raw TF-IDF cosine rarely exceeds 0.65
            tfidf_score = min(100.0, tfidf_score * 145.0)
        except Exception:
            tfidf_score = 50.0

    match_pct = round(min(100.0, max(0.0, skill_score * 0.65 + tfidf_score * 0.35)), 1)

    # Extract top relevant keywords from JD
    jd_words = re.findall(r"\b[a-zA-Z][a-zA-Z0-9+#.-]{2,}\b", jd_text or "")
    stop = {"the", "and", "for", "with", "that", "this", "from", "you", "will", "your", "our", "are", "have", "about", "role", "team", "work", "experience", "years"}
    unique_kw = []
    seen = set()
    for w in jd_words:
        wl = w.lower()
        if wl not in stop and wl not in seen:
            seen.add(wl)
            if wl in resume_text.lower():
                unique_kw.append(w)
        if len(unique_kw) >= 12:
            break

    suggestions = []
    if missing_skills:
        suggestions.append(
            f"Add authentic project experience or coursework covering: {', '.join(missing_skills[:5])}."
        )
    if not re.search(r"\b\d+\s*(%|x|ms|s|users|requests|lakh|k)\b", resume_text, re.I):
        suggestions.append(
            "Quantify your impact using measurable metrics (e.g., latency reduced by 30%, accuracy improved to 92%)."
        )
    if len(resume_text.split()) < 150:
        suggestions.append(
            "Expand your project and internship descriptions with architecture decisions, tools used, and outcomes."
        )
    if not re.search(r"\b(github|linkedin|portfolio)\b", resume_text, re.I):
        suggestions.append("Include clickable GitHub, LinkedIn, or live portfolio links at the top of your resume.")
    if not suggestions:
        suggestions.append("Strong alignment! Tailor your top 2 bullet points directly to the target role title and responsibilities.")

    return {
        "extracted_skills": extracted,
        "education": extract_education(resume_text),
        "experience": extract_experience(resume_text),
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "relevant_keywords": unique_kw,
        "skill_coverage_pct": round(skill_score, 1),
        "semantic_similarity_pct": round(tfidf_score, 1),
        "match_percentage": match_pct,
        "suggestions": suggestions,
        "engine_note": "Computed using scikit-learn TF-IDF cosine similarity and structured NLP skill taxonomy.",
    }
