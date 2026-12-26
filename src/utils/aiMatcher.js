const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will', 'your', 'about',
  'into', 'over', 'more', 'such', 'high', 'core', 'team', 'work', 'role', 'using',
  'you', 'our', 'are', 'who', 'can', 'all', 'has', 'had', 'was', 'were', 'been',
  'close', 'closely', 'experience', 'years', 'year', 'building', 'ship', 'strong',
]);

function normalize(text) {
  return (text || '').toLowerCase();
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsTerm(haystack, term) {
  const lower = normalize(term);
  if (!lower) return false;
  if (lower.includes('.') || lower.includes('/') || lower.includes('+')) {
    return haystack.includes(lower);
  }
  const regex = new RegExp(`(^|[^a-z0-9])${escapeRegExp(lower)}([^a-z0-9]|$)`, 'i');
  return regex.test(haystack);
}

function extractYears(text) {
  const matches = [...(text || '').matchAll(/(\d{1,2})\+?\s*(?:years?|yrs?)/gi)];
  if (!matches.length) return 2;
  return Math.max(...matches.map((m) => Math.min(25, parseInt(m[1], 10))));
}

function detectEducationScore(text) {
  const lower = normalize(text);
  if (/\bph\.?d\b|\bdoctorate\b/.test(lower)) return 98;
  if (/\bm\.?s\.?\b|\bm\.?sc\b|\bmaster'?s\b|\bm\.?des\b|\bmba\b/.test(lower)) return 93;
  if (/\bb\.?s\.?\b|\bb\.?a\.?\b|\bb\.?tech\b|\bbachelor'?s\b|\bb\.?f\.?a\b/.test(lower)) return 85;
  if (/\bbootcamp\b|\bcertificate\b|\bassociate\b/.test(lower)) return 72;
  return 65;
}

function extractKeywords(text) {
  const words = normalize(text)
    .replace(/[^a-z0-9+\s/-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  return [...new Set(words)];
}

export function computeWeightedScore(breakdown, weights) {
  const wSkills = Number(weights?.skills ?? 45);
  const wExp = Number(weights?.experience ?? 25);
  const wEdu = Number(weights?.education ?? 15);
  const wKey = Number(weights?.keywords ?? 15);
  const totalWeight = wSkills + wExp + wEdu + wKey || 100;

  const raw =
    (breakdown.skills * wSkills +
      breakdown.experience * wExp +
      breakdown.education * wEdu +
      breakdown.keywords * wKey) /
    totalWeight;

  return Math.max(0, Math.min(100, Math.round(raw)));
}

export function analyzeResumeMatch({ job, customJD, resumeText, weights }) {
  const lowerResume = normalize(resumeText);
  const requiredSkills = job?.requiredSkills || [];
  const jdText = job ? `${job.title} ${job.description} ${requiredSkills.join(' ')}` : customJD || '';
  const minYears = job?.minYears ?? 4;

  // Derive target skills from job or custom JD
  let targetSkills = requiredSkills;
  if (!targetSkills.length && customJD) {
    const commonTech = [
      'React', 'TypeScript', 'JavaScript', 'Node.js', 'Python', 'Java', 'Go', 'SQL',
      'PostgreSQL', 'GraphQL', 'AWS', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD',
      'PyTorch', 'NLP', 'Transformers', 'FastAPI', 'Figma', 'Design Systems',
      'Accessibility', 'UX Research', 'CSS', 'REST APIs', 'Redis', 'Git',
    ];
    const lowerJD = normalize(customJD);
    targetSkills = commonTech.filter((skill) => containsTerm(lowerJD, skill));
    if (!targetSkills.length) {
      targetSkills = extractKeywords(customJD).slice(0, 8);
    }
  }

  const matchedSkills = targetSkills.filter((skill) => containsTerm(lowerResume, skill));
  const missingSkills = targetSkills.filter((skill) => !containsTerm(lowerResume, skill));

  const skillScore = targetSkills.length
    ? Math.round((matchedSkills.length / targetSkills.length) * 100)
    : 50;

  const yearsDetected = extractYears(resumeText);
  const experienceScore =
    yearsDetected >= minYears
      ? Math.min(100, 88 + Math.min(12, (yearsDetected - minYears) * 3))
      : Math.max(35, Math.round((yearsDetected / Math.max(1, minYears)) * 82));

  const educationScore = detectEducationScore(resumeText);

  const jdKeywords = extractKeywords(jdText).slice(0, 24);
  const matchedKeywords = jdKeywords.filter((kw) => lowerResume.includes(kw));
  const keywordScore = jdKeywords.length
    ? Math.min(100, Math.round((matchedKeywords.length / jdKeywords.length) * 135))
    : 50;

  const scoreBreakdown = {
    skills: skillScore,
    experience: experienceScore,
    education: educationScore,
    keywords: keywordScore,
  };

  const overallScore = computeWeightedScore(scoreBreakdown, weights);

  let recommendation = 'Hold / Archive';
  let recommendationTone = 'danger';
  let verdict = 'Significant gaps against core requirements. Consider for junior roles or archive.';

  if (overallScore >= 85) {
    recommendation = 'Fast-Track to Interview';
    recommendationTone = 'success';
    verdict = 'Strong alignment across required skills, experience depth, and role signals.';
  } else if (overallScore >= 70) {
    recommendation = 'Advance to Screening';
    recommendationTone = 'warning';
    verdict = 'Promising candidate with solid foundations. Probe missing skills during phone screen.';
  }

  const interviewQuestions = [];
  if (matchedSkills[0]) {
    interviewQuestions.push(
      `Walk through a production system where you used ${matchedSkills[0]} at scale — what trade-offs did you make?`
    );
  }
  if (missingSkills.length > 0) {
    interviewQuestions.push(
      `This role relies heavily on ${missingSkills.slice(0, 2).join(' and ')}. How would you ramp up or apply adjacent experience?`
    );
  } else {
    interviewQuestions.push(
      `How have you mentored teammates or improved engineering quality across your recent projects?`
    );
  }
  interviewQuestions.push(
    `Describe a measurable outcome (latency, conversion, reliability, or hiring speed) you directly drove in your last role.`
  );

  return {
    overallScore,
    scoreBreakdown,
    matchedSkills,
    missingSkills,
    yearsDetected,
    minYears,
    recommendation,
    recommendationTone,
    verdict,
    interviewQuestions,
  };
}
