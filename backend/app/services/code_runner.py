import httpx
from app.core.config import settings

CODING_PROBLEMS = [
    {
        "id": "two-sum",
        "title": "Two Sum Indices",
        "difficulty": "Easy",
        "category": "Arrays & Hashing",
        "description": "Given a list of integers `nums` and an integer `target`, print the space-separated indices `i j` (0-based, i < j) such that nums[i] + nums[j] == target.",
        "starter_code": {
            "python": "import sys\ndata = sys.stdin.read().strip().split()\nn = int(data[0])\nnums = list(map(int, data[1:1+n]))\ntarget = int(data[1+n])\nseen = {}\nfor i, x in enumerate(nums):\n    if target - x in seen:\n        print(seen[target - x], i)\n        break\n    seen[x] = i\n",
            "javascript": "const fs = require('fs');\nconst d = fs.readFileSync(0,'utf8').trim().split(/\\s+/).map(Number);\nconst n = d[0], nums = d.slice(1, 1+n), target = d[1+n];\nconst map = new Map();\nfor (let i = 0; i < n; i++) {\n  if (map.has(target - nums[i])) { console.log(map.get(target - nums[i]), i); break; }\n  map.set(nums[i], i);\n}\n",
        },
        "test_cases": [
            {"input": "4\n2 7 11 15\n9", "expected": "0 1"},
            {"input": "3\n3 2 4\n6", "expected": "1 2"},
            {"input": "2\n3 3\n6", "expected": "0 1"},
        ],
    },
    {
        "id": "valid-palindrome",
        "title": "Alphanumeric Palindrome",
        "difficulty": "Easy",
        "category": "Strings",
        "description": "Read a string line and print `true` if it is a palindrome ignoring case and non-alphanumeric characters, otherwise print `false`.",
        "starter_code": {
            "python": "import sys, re\ns = re.sub(r'[^a-z0-9]', '', sys.stdin.read().lower())\nprint('true' if s == s[::-1] else 'false')\n",
            "javascript": "const fs = require('fs');\nconst s = fs.readFileSync(0,'utf8').toLowerCase().replace(/[^a-z0-9]/g, '');\nconsole.log(s === s.split('').reverse().join('') ? 'true' : 'false');\n",
        },
        "test_cases": [
            {"input": "A man, a plan, a canal: Panama", "expected": "true"},
            {"input": "race a car", "expected": "false"},
            {"input": "No 'x' in Nixon", "expected": "true"},
        ],
    },
    {
        "id": "max-subarray",
        "title": "Maximum Subarray Sum",
        "difficulty": "Medium",
        "category": "Dynamic Programming",
        "description": "Read `n` followed by `n` integers. Print the maximum sum of any contiguous non-empty subarray (Kadane's Algorithm).",
        "starter_code": {
            "python": "import sys\ndata = list(map(int, sys.stdin.read().strip().split()))\nn, nums = data[0], data[1:1+data[0]]\ncur = best = nums[0]\nfor x in nums[1:]:\n    cur = max(x, cur + x)\n    best = max(best, cur)\nprint(best)\n",
            "javascript": "const fs = require('fs');\nconst d = fs.readFileSync(0,'utf8').trim().split(/\\s+/).map(Number);\nconst nums = d.slice(1, 1+d[0]);\nlet cur = nums[0], best = nums[0];\nfor (let i = 1; i < nums.length; i++) { cur = Math.max(nums[i], cur + nums[i]); best = Math.max(best, cur); }\nconsole.log(best);\n",
        },
        "test_cases": [
            {"input": "9\n-2 1 -3 4 -1 2 1 -5 4", "expected": "6"},
            {"input": "1\n5", "expected": "5"},
            {"input": "5\n5 4 -1 7 8", "expected": "23"},
        ],
    },
]


def get_sandbox_status() -> dict:
    if settings.PISTON_API_URL.strip():
        return {"configured": True, "provider": "piston"}
    if settings.JUDGE0_API_URL.strip():
        return {"configured": True, "provider": "judge0"}
    return {
        "configured": False,
        "provider": "sandbox_unconfigured",
        "note": "Arbitrary code is never executed on the main backend server. Configure PISTON_API_URL or JUDGE0_API_URL in backend/.env to enable live sandbox execution.",
    }


async def execute_against_tests(language: str, code: str, test_cases: list[dict]) -> dict:
    """Safely delegate code execution to an external isolated sandbox (Piston or Judge0)."""
    lang = language.lower().strip()

    if settings.PISTON_API_URL.strip():
        runtime_map = {"python": ("python", "3.10.0"), "javascript": ("javascript", "18.15.0"), "java": ("java", "15.0.2"), "cpp": ("c++", "10.2.0")}
        r_lang, r_ver = runtime_map.get(lang, (lang, "*"))
        results = []
        passed = 0
        async with httpx.AsyncClient(timeout=20.0) as client:
            for tc in test_cases:
                resp = await client.post(
                    f"{settings.PISTON_API_URL.rstrip('/')}/execute",
                    json={"language": r_lang, "version": r_ver, "files": [{"content": code}], "stdin": tc["input"]},
                )
                resp.raise_for_status()
                out = ((resp.json().get("run") or {}).get("stdout") or "").strip()
                ok = out == tc["expected"].strip()
                if ok:
                    passed += 1
                results.append({"input": tc["input"], "expected": tc["expected"], "actual": out, "passed": ok})
        score_pct = round((passed / len(test_cases)) * 100.0, 1) if test_cases else None
        return {
            "execution_mode": "piston",
            "passed_count": passed,
            "total_tests": len(test_cases),
            "score_pct": score_pct,
            "results": results,
            "stdout_summary": f"Executed safely on Piston sandbox: {passed}/{len(test_cases)} test cases passed.",
        }

    if settings.JUDGE0_API_URL.strip():
        lang_ids = {"python": 71, "javascript": 63, "java": 62, "cpp": 54}
        lang_id = lang_ids.get(lang, 71)
        headers = {"Content-Type": "application/json"}
        if settings.JUDGE0_API_KEY.strip():
            headers["X-RapidAPI-Key"] = settings.JUDGE0_API_KEY.strip()
        results = []
        passed = 0
        async with httpx.AsyncClient(timeout=25.0) as client:
            for tc in test_cases:
                resp = await client.post(
                    f"{settings.JUDGE0_API_URL.rstrip('/')}/submissions?base64_encoded=false&wait=true",
                    headers=headers,
                    json={"source_code": code, "language_id": lang_id, "stdin": tc["input"]},
                )
                resp.raise_for_status()
                out = (resp.json().get("stdout") or "").strip()
                ok = out == tc["expected"].strip()
                if ok:
                    passed += 1
                results.append({"input": tc["input"], "expected": tc["expected"], "actual": out, "passed": ok})
        score_pct = round((passed / len(test_cases)) * 100.0, 1) if test_cases else None
        return {
            "execution_mode": "judge0",
            "passed_count": passed,
            "total_tests": len(test_cases),
            "score_pct": score_pct,
            "results": results,
            "stdout_summary": f"Executed safely on Judge0 sandbox: {passed}/{len(test_cases)} test cases passed.",
        }

    # Secure default: NEVER run submitted code directly on the FastAPI host!
    return {
        "execution_mode": "sandbox_unconfigured",
        "passed_count": 0,
        "total_tests": len(test_cases),
        "score_pct": None,  # Incomplete / not executed — never coerced to 0!
        "results": [],
        "stdout_summary": (
            "Submission saved for review. Live execution sandbox (PISTON_API_URL or JUDGE0_API_URL) "
            "is not configured in backend/.env. Arbitrary code is intentionally never executed on the main server."
        ),
    }
