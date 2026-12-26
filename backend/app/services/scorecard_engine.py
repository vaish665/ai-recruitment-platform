def check_resume_integrity(
    claimed_skills: list[str],
    mock_test_pct: float | None,
    interview_pct: float | None,
    coding_pct: float | None,
) -> list[dict]:
    """
    Neutral, evidence-based verification flags for human review ONLY.
    Never labels a candidate as fraudulent.
    """
    flags = []
    if len(claimed_skills) >= 12 and mock_test_pct is not None and mock_test_pct < 45:
        flags.append({
            "severity": "info",
            "category": "Skills vs. Mock Test",
            "message": (
                f"Resume lists {len(claimed_skills)} technical skills while the recent mock test scored "
                f"{mock_test_pct}%. Recommend human follow-up to clarify depth across claimed tools."
            ),
        })
    if coding_pct is not None and interview_pct is not None and abs(coding_pct - interview_pct) >= 40:
        flags.append({
            "severity": "info",
            "category": "Cross-Assessment Variance",
            "message": (
                f"Notable gap between coding score ({coding_pct}%) and interview score ({interview_pct}%). "
                "Consider a short live technical conversation for balanced verification."
            ),
        })
    return flags


def build_explainable_scorecard(
    resume_match_pct: float | None,
    mock_test_pct: float | None,
    interview_pct: float | None,
    coding_pct: float | None,
    claimed_skills: list[str],
    missing_skills: list[str],
) -> dict:
    """
    Computes an explainable overall percentage ONLY across COMPLETED assessments.
    Missing/incomplete assessments stay None and are never treated as 0.
    """
    weights = {
        "resume_match": (0.30, resume_match_pct, "Resume-Job Match"),
        "mock_test": (0.25, mock_test_pct, "AI Mock Test"),
        "interview": (0.25, interview_pct, "AI Voice Interview"),
        "coding": (0.20, coding_pct, "Coding Assessment"),
    }

    completed = []
    incomplete = []
    weighted_sum = 0.0
    weight_total = 0.0
    breakdown = {}

    for key, (base_w, val, label) in weights.items():
        if val is not None:
            completed.append(label)
            weighted_sum += val * base_w
            weight_total += base_w
            breakdown[key] = {"label": label, "score": round(val, 1), "base_weight": base_w, "status": "completed"}
        else:
            incomplete.append(label)
            breakdown[key] = {"label": label, "score": None, "base_weight": base_w, "status": "incomplete"}

    overall_pct = round(weighted_sum / weight_total, 1) if weight_total > 0 else None

    strengths = []
    improvements = []
    for key, info in breakdown.items():
        if info["score"] is None:
            continue
        if info["score"] >= 75:
            strengths.append(f"Strong {info['label']} ({info['score']}%)")
        elif info["score"] < 60:
            improvements.append(f"Strengthen {info['label']} (currently {info['score']}%)")

    if missing_skills:
        improvements.append(f"Close skill gaps in: {', '.join(missing_skills[:4])}")
    if incomplete:
        improvements.append(f"Complete pending assessments for a fuller evaluation: {', '.join(incomplete)}")

    recommended_topics = list(missing_skills[:5])
    if not recommended_topics:
        recommended_topics = ["System Design Basics", "DSA Problem Solving", "Behavioral STAR Storytelling"]

    integrity_flags = check_resume_integrity(claimed_skills, mock_test_pct, interview_pct, coding_pct)

    return {
        "resume_match_pct": round(resume_match_pct, 1) if resume_match_pct is not None else None,
        "mock_test_pct": round(mock_test_pct, 1) if mock_test_pct is not None else None,
        "interview_pct": round(interview_pct, 1) if interview_pct is not None else None,
        "coding_pct": round(coding_pct, 1) if coding_pct is not None else None,
        "overall_pct": overall_pct,
        "completed_components": completed,
        "incomplete_components": incomplete,
        "explanation": {
            "formula": "Normalized weighted average over completed components only (incomplete items excluded, never treated as 0).",
            "active_weight_total": round(weight_total, 2),
            "components": breakdown,
        },
        "strengths": strengths or ["Complete at least one assessment or resume match to unlock strengths."],
        "improvements": improvements,
        "recommended_topics": recommended_topics,
        "integrity_flags": integrity_flags,
        "human_review_note": (
            "AI-generated scores and verification flags exist solely to support human review "
            "and must not independently determine final hiring outcomes."
        ),
    }
