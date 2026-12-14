"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { generateCompassUPdf } from "./pdfReport";
import AcademicRoadmap from "./AcademicRoadmap";
import { getCareerDescription, careerDescriptionNote } from "./careerDescriptions";

const previewDatabase = process.env.NEXT_PUBLIC_VERCEL_ENV === "preview";
const previewDatabaseValid = [
  "https://myiusiynsdxsnwbtngad.supabase.co",
  "https://duzvkurlylnjixlhvwfk.supabase.co",
].includes(process.env.NEXT_PUBLIC_SUPABASE_URL) && Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
const SUPABASE_URL =
  previewDatabase ? (previewDatabaseValid ? process.env.NEXT_PUBLIC_SUPABASE_URL : 'https://invalid.invalid') : process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://xvvgalifibyqwebasalx.supabase.co";
const SUPABASE_KEY =
  previewDatabase ? (previewDatabaseValid ? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY : '') : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_lWtjaYYRk4hd1Bb-yKG3eA_CxF4CW9-";
const baseHeaders = {
  apikey: SUPABASE_KEY,
  "Content-Type": "application/json",
};
const choices = [
  "Strongly disagree",
  "Disagree",
  "Neutral",
  "Agree",
  "Strongly agree",
];

function getSession() {
  try {
    return JSON.parse(localStorage.getItem("compassu_session") || "null");
  } catch {
    return null;
  }
}
let sessionRefreshPromise = null;
function saveSession(session) {
  if (session?.access_token) {
    localStorage.setItem("compassu_session", JSON.stringify(session));
  }
  return session;
}
function sessionExpiresSoon(session, leewaySeconds = 60) {
  if (!session?.access_token) return true;
  if (!session.expires_at) return false;
  return Number(session.expires_at) * 1000 <= Date.now() + leewaySeconds * 1000;
}
async function refreshCompassUSession(current = getSession(), force = false) {
  if (!current?.refresh_token) {
    if (force || sessionExpiresSoon(current)) {
      localStorage.removeItem("compassu_session");
      throw new Error("Your CompassU session expired. Please sign in again.");
    }
    return current;
  }
  if (!force && !sessionExpiresSoon(current)) return current;
  if (!sessionRefreshPromise) {
    sessionRefreshPromise = fetch(
      `${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`,
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({ refresh_token: current.refresh_token }),
      },
    )
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok || !body?.access_token) {
          localStorage.removeItem("compassu_session");
          throw new Error("Your CompassU session expired. Please sign in again.");
        }
        return saveSession(body);
      })
      .finally(() => {
        sessionRefreshPromise = null;
      });
  }
  return sessionRefreshPromise;
}
function authHeaders() {
  const s = getSession();
  return {
    ...baseHeaders,
    ...(s?.access_token ? { Authorization: `Bearer ${s.access_token}` } : {}),
  };
}
async function api(path, options = {}) {
  if (!SUPABASE_URL || !SUPABASE_KEY)
    throw new Error("CompassU environment variables are not configured.");
  await refreshCompassUSession();
  const request = () =>
    fetch(`${SUPABASE_URL}${path}`, {
      ...options,
      headers: { ...authHeaders(), ...(options.headers || {}) },
    });
  let response = await request();
  if (response.status === 401 && getSession()?.refresh_token) {
    await refreshCompassUSession(getSession(), true);
    response = await request();
  }
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!response.ok)
    throw new Error(
      body?.message ||
        body?.msg ||
        body?.error_description ||
        body?.error ||
        `Request failed (${response.status})`,
    );
  return body;
}
const money = (value) =>
  value == null ? "Unavailable" : `$${Number(value).toLocaleString()}`;
const jobUrl = (provider, role, location = "") => {
  const q = encodeURIComponent(role || "");
  const l = encodeURIComponent(location || "");
  if (provider === "indeed")
    return `https://www.indeed.com/jobs?q=${q}${location ? `&l=${l}` : ""}`;
  if (provider === "linkedin")
    return `https://www.linkedin.com/jobs/search/?keywords=${q}${location ? `&location=${l}` : ""}`;
  if (provider === "ziprecruiter")
    return `https://www.ziprecruiter.com/jobs-search?search=${q}${location ? `&location=${l}` : ""}`;
  return `https://www.google.com/search?q=${encodeURIComponent(`${role || ""} jobs${location ? ` ${location}` : ""}`)}`;
};
const normalizeWebsite = (website) => {
  if (!website) return null;
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
};
// Florida College System membership verified against FLDOE's Our Colleges directory.
const floridaCollegeSystemIds = new Set([132709,133021,132851,133386,132693,135160,133960,133508,133702,134343,134495,134608,135188,135717,136145,136233,136358,136400,136473,136516,137281,137078,137096,137209,137315,135391,137759,138187]);
const institutionType = (institution) => {
  if (floridaCollegeSystemIds.has(Number(institution?.id))) return "community";
  const sector = Number(institution?.sector);
  if (sector === 4) return "community";
  if ([1, 2, 3].includes(sector)) return "four-year";
  return "other";
};

async function loadCollegeDestinations(url, headers, singlePage = false) {
  const rows = [];
  const pageSize = 750;
  for (let offset = 0; ; offset += pageSize) {
    const response = await fetch(`${url}&limit=${singlePage ? 1 : pageSize}&offset=${offset}`, { headers });
    const page = await response.json();
    if (!response.ok || !Array.isArray(page)) {
      throw new Error(page?.message || "Unable to load college destinations.");
    }
    rows.push(...page);
    if (singlePage || page.length < pageSize) return rows;
  }
}

const isPublicAssociateOption = (row) =>
  [1, 4].includes(Number(row.institutions?.sector)) &&
  Array.isArray(row.award_levels) && row.award_levels.some((level) => Number(level) === 3);

function addTransferStartingPoints(exactRows, transferRows, state, type, mode) {
  if (mode !== "open" || type !== "community") return exactRows;
  const seen = new Set(exactRows.map((row) => Number(row.institutions?.id)));
  const supplemental = transferRows.filter((row) => {
    const inst = row.institutions;
    const id = Number(inst?.id);
    if (!id || seen.has(id) || !isPublicAssociateOption(row) ||
        (state !== "ALL" && inst.state !== state)) return false;
    seen.add(id);
    return true;
  });
  return [...exactRows, ...supplemental];
}

export default function Home() {
  const [view, setView] = useState("landing"),
    [session, setSession] = useState(null),
    [authMode, setAuthMode] = useState("signup"),
    [form, setForm] = useState({
      email: "",
      password: "",
      first_name: "",
      last_name: "",
    }),
    [message, setMessage] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [questions, setQuestions] = useState([]),
    [questionIndex, setQuestionIndex] = useState(0),
    [answers, setAnswers] = useState({}),
    [savingAnswer, setSavingAnswer] = useState(false),
    [attempt, setAttempt] = useState(null),
    [attemptId, setAttemptId] = useState(null),
    [matches, setMatches] = useState([]),
    [selectedMajor, setSelectedMajor] = useState(null),
    [careers, setCareers] = useState([]),
    [colleges, setColleges] = useState([]),
    [transferColleges, setTransferColleges] = useState(null),
    [transferStatus, setTransferStatus] = useState("idle"),
    [homePrograms, setHomePrograms] = useState([]),
    [traits, setTraits] = useState([]),
    [recommendationScope, setRecommendationScope] = useState({ mode: "open" }),
    [openCareer, setOpenCareer] = useState(null),
    [stateFilter, setStateFilter] = useState("ALL"),
    [collegeType, setCollegeType] = useState("ALL"),
    [favorites, setFavorites] = useState(new Set()),
    [compare, setCompare] = useState([]),
    [jobLocation, setJobLocation] = useState(""),
    [openingsSearch, setOpeningsSearch] = useState(null),
    [openingsResult, setOpeningsResult] = useState(null);

  useEffect(() => {
    if (!openingsSearch || !careers.length) return;
    const { location } = openingsSearch;
    const controller = new AbortController();
    const visibleCareers = careers.slice(0, 5);
    Promise.all(visibleCareers.map(async ({ occupations }) => {
      if (!occupations?.name) return {};
      const params = new URLSearchParams({ occupation: occupations.name, location });
      try {
        const response = await fetch(`/api/local-career-openings?${params}`, {
          signal: controller.signal,
        });
        const data = await response.json();
        if (response.status === 422) return { message: data.error };
        if (!response.ok) return { failed: true };
        return { ...data, id: occupations.id };
      } catch {
        return { failed: true };
      }
    })).then((results) => {
      if (controller.signal.aborted) return;
      const projections = new Map(results
        .filter((result) => result.available && Number.isFinite(result.annualOpenings))
        .map((result) => [result.id, result]));
      const area = results.find((result) => result.area)?.area;
      let message = results.find((result) => result.message)?.message;
      if (projections.size) {
        message = `Showing available state projections for ${area}. Careers without a state figure show the U.S. figure.`;
      } else if (!message) {
        message = results.some((result) => result.failed)
          ? "State projections could not be loaded. U.S. figures are shown. Try applying the location again."
          : `State projections are unavailable for these careers${area ? ` in ${area}` : ""}. U.S. figures are shown.`;
      }
      setOpeningsResult({ search: openingsSearch, careers, projections, message });
    });

    return () => controller.abort();
  }, [careers, openingsSearch]);

  const currentOpenings = openingsResult?.search === openingsSearch &&
    openingsResult.careers === careers ? openingsResult : null;

  async function loadRecommendationScope(current = session) {
    try {
      current = await refreshCompassUSession(current);
      setSession(current);
      const response = await fetch("/api/account/recommendation-scope", {
        headers: { Authorization: `Bearer ${current.access_token}` },
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body?.error || "Unable to load institution settings");
      const scope = body || { mode: "open" };
      setRecommendationScope(scope);
      return scope;
    } catch (error) {
      console.error(error);
      const scope = { mode: "unavailable", configuration_error: true };
      setRecommendationScope(scope);
      return scope;
    }
  }
  async function signup() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          data: { first_name: form.first_name, last_name: form.last_name },
        }),
      });
      const text = await response.text();
      let body = {};
      try {
        body = text ? JSON.parse(text) : {};
      } catch {
        throw new Error(
          `Account service returned an unexpected response (${response.status}).`,
        );
      }
      if (!response.ok)
        throw new Error(
          body.msg || body.error_description || "Unable to create account",
        );
      if (body.access_token) {
        localStorage.setItem("compassu_session", JSON.stringify(body));
        setSession(body);
        await api("/rest/v1/profiles", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({
            id: body.user.id,
            first_name: form.first_name,
            last_name: form.last_name,
          }),
        });
        setView("dashboard");
      } else
        setMessage(
          "Account created. Check your email to confirm your address, then log in.",
        );
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function login() {
    setBusy(true);
    setMessage("");
    try {
      let body = null;
      for (let attempt = 0; attempt < 8; attempt++) {
        const response = await fetch(
          `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
          {
            method: "POST",
            headers: baseHeaders,
            body: JSON.stringify({
              email: form.email,
              password: form.password,
            }),
          },
        );
        const text = await response.text();
        let parsed = {};
        try {
          parsed = text ? JSON.parse(text) : {};
        } catch {
          throw new Error(
            `Login service returned an unexpected response (${response.status}). Please try again.`,
          );
        }
        if (response.ok) {
          body = parsed;
          break;
        }
        if (response.status !== 429)
          throw new Error(
            parsed.error_description ||
              parsed.msg ||
              parsed.message ||
              "Login failed",
          );
        setMessage(
          "A large number of students are signing in right now. CompassU is connecting you automatically. Please keep this page open.",
        );
        const retryAfter = Number(response.headers.get("Retry-After") || 0);
        const base = Math.min(6 + attempt * 3, 18);
        const waitSeconds =
          retryAfter > 0
            ? Math.max(retryAfter, base + Math.random() * 8)
            : base + Math.random() * 12;
        await new Promise((resolve) =>
          setTimeout(resolve, Math.min(waitSeconds, 25) * 1000),
        );
      }
      if (!body)
        throw new Error(
          "CompassU is experiencing unusually heavy sign-in traffic. Please wait a moment and try again.",
        );
      localStorage.setItem("compassu_session", JSON.stringify(body));
      setSession(body);
      setMessage("");
      setView("dashboard");
      const scope = await loadRecommendationScope(body);
      await Promise.all([loadResults(body, scope), loadFavorites(body)]);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  function logout() {
    localStorage.removeItem("compassu_session");
    setSession(null);
    setView("landing");
    setMatches([]);
    setSelectedMajor(null);
  }
  const answerLock = useRef(false);
  const hasAnswer = (id) => Number.isInteger(answers[id]) && answers[id] >= 1 && answers[id] <= choices.length;
  async function startAssessment() {
    setBusy(true);
    setNotice("");
    try {
      const qs = await api(
        "/rest/v1/assessment_questions?is_active=eq.true&select=id,question_number,dimension,question_text&order=question_number.asc",
      );
      setQuestions(qs);
      let rows = await api(
        `/rest/v1/assessment_attempts?user_id=eq.${session.user.id}&status=eq.in_progress&select=*&order=started_at.desc&limit=1`,
      );
      let current = rows?.[0];
      if (!current)
        current = (
          await api("/rest/v1/assessment_attempts?select=*", {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({ user_id: session.user.id }),
          })
        )[0];
      setAttempt(current);
      const saved = await api(
        `/rest/v1/assessment_responses?attempt_id=eq.${current.id}&select=question_id,response_value`,
      );
      const mapped = {};
      saved.forEach((row) => {
        mapped[row.question_id] = Number(row.response_value.value);
      });
      setAnswers(mapped);
      const firstMissing = qs.findIndex((q) => !mapped[q.id]);
      setQuestionIndex(firstMissing < 0 ? 0 : firstMissing);
      setView("assessment");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function answer(value) {
    const q = questions[questionIndex];
    if (!q || answerLock.current || busy || !Number.isInteger(value) || value < 1 || value > choices.length) return;
    answerLock.current = true;
    setSavingAnswer(true);
    setMessage("");
    try {
      await api(
        "/rest/v1/assessment_responses?on_conflict=attempt_id,question_id",
        {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({
            attempt_id: attempt.id,
            user_id: session.user.id,
            question_id: q.id,
            response_value: { value },
          }),
        },
      );
      setAnswers((previous) => ({ ...previous, [q.id]: value }));
      setQuestionIndex((current) => current === questionIndex ? Math.min(current + 1, questions.length - 1) : current);
    } catch (error) {
      setMessage(error.message || "Your answer could not be saved. Please try again.");
    } finally {
      answerLock.current = false;
      setSavingAnswer(false);
    }
  }
  async function finishAssessment() {
    if (answerLock.current || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const missing = questions.findIndex((q) => !hasAnswer(q.id));
      if (!questions.length || missing >= 0) {
        if (missing >= 0) setQuestionIndex(missing);
        throw new Error("Please answer every question before finishing.");
      }
      const result = await api("/rest/v1/rpc/finalize_assessment", {
        method: "POST",
        body: JSON.stringify({ p_attempt_id: attempt.id }),
      });
      setAttemptId(attempt.id);
      setMatches(result);
      setView("dashboard");
      if (result[0]) await exploreMajor(result[0], session, attempt.id, recommendationScope, result.slice(0, 10));
      const delivery = await emailResults(attempt.id, true);
      if (delivery?.sent)
        setNotice("Your CompassU roadmap was emailed to your account address.");
      else if (delivery?.delivery_configured === false)
        setNotice(
          "Your results are ready. Automatic email delivery is prepared but the CompassU sending domain/API key still needs to be connected.",
        );
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function loadResults(current = session, scope = recommendationScope) {
    try {
      const headers = {
        ...baseHeaders,
        Authorization: `Bearer ${current.access_token}`,
      };
      const attempts = await fetch(
        `${SUPABASE_URL}/rest/v1/assessment_attempts?user_id=eq.${current.user.id}&status=eq.completed&select=id&order=completed_at.desc&limit=1`,
        { headers },
      ).then((r) => r.json());
      if (!attempts?.[0]) return;
      setAttemptId(attempts[0].id);
      let rows = await fetch(
        `${SUPABASE_URL}/rest/v1/major_matches?attempt_id=eq.${attempts[0].id}&select=major_id,match_score,rank,majors(name)&order=rank.asc`,
        { headers },
      ).then((r) => r.json());
      rows =
        Array.isArray(rows) && rows.length
          ? rows.map((r) => ({
              major_id: r.major_id,
              major_name: r.majors?.name,
              match_score: r.match_score,
              rank: r.rank,
            }))
          : await fetch(`${SUPABASE_URL}/rest/v1/rpc/finalize_assessment`, {
              method: "POST",
              headers,
              body: JSON.stringify({ p_attempt_id: attempts[0].id }),
            }).then((r) => r.json());
      if (Array.isArray(rows)) {
        setMatches(rows.slice(0, 10));
        if (rows[0])
          await exploreMajor(rows[0], current, attempts[0].id, scope, rows.slice(0, 10));
      }
    } catch (error) {
      console.error(error);
    }
  }
  async function exploreMajor(
    major,
    current = session,
    currentAttemptId = attemptId,
    scope = recommendationScope,
    assessmentMajors = matches,
  ) {
    setSelectedMajor(major);
    setBusy(true);
    setOpenCareer(null);
    try {
      const headers = {
        ...baseHeaders,
        Authorization: `Bearer ${current.access_token}`,
      };
      const homeFilter =
        scope?.mode === "home_institution" && scope?.institution_id
          ? `&institution_id=eq.${scope.institution_id}`
          : "";
      const [careerRows, collegeRows, traitRows] = await Promise.all([
        fetch(
          `${SUPABASE_URL}/rest/v1/major_occupations?major_id=eq.${major.major_id}&select=relevance_weight,occupations(id,name,soc_code,median_salary,salary_year,outlook_percent,typical_education,annual_openings,projection_start_year,projection_end_year,work_experience,on_the_job_training)&order=relevance_weight.desc&limit=12`,
          { headers },
        ).then((r) => r.json()),
        (scope?.mode === "home_institution" && !scope?.institution_id) ||
        scope?.mode === "unavailable"
          ? Promise.resolve([])
          : loadCollegeDestinations(
              `${SUPABASE_URL}/rest/v1/institution_majors?major_id=eq.${major.major_id}${homeFilter}&select=completions_total,award_levels,source_year,institutions(id,name,city,state,website,sector,highest_award_level)&order=completions_total.desc.nullslast,institution_id.asc`,
              headers,
              Boolean(homeFilter),
            ),
        currentAttemptId
          ? fetch(`${SUPABASE_URL}/rest/v1/rpc/get_major_explanation`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                p_attempt_id: currentAttemptId,
                p_major_id: major.major_id,
              }),
            }).then((r) => r.json())
          : Promise.resolve([]),
      ]);
      let resolvedCareerRows = Array.isArray(careerRows) ? careerRows : [];
      if (resolvedCareerRows.length < 3) {
        try {
          const majorDetail = await fetch(
            `${SUPABASE_URL}/rest/v1/majors?id=eq.${major.major_id}&select=cip_code&limit=1`,
            { headers },
          ).then((r) => r.json());
          const cipCode = majorDetail?.[0]?.cip_code;
          const cipFamily = cipCode ? String(cipCode).split(".").slice(0, 2).join(".").slice(0, 5) : null;
          if (cipFamily) {
            const familyMajors = await fetch(
              `${SUPABASE_URL}/rest/v1/majors?cip_code=like.${cipFamily}*&select=id,name,cip_code&limit=50`,
              { headers },
            ).then((r) => r.json());
            const relatedIds = (Array.isArray(familyMajors) ? familyMajors : [])
              .map((row) => row.id)
              .filter((id) => Number(id) !== Number(major.major_id));
            if (relatedIds.length) {
              const relatedRows = await fetch(
                `${SUPABASE_URL}/rest/v1/major_occupations?major_id=in.(${relatedIds.join(",")})&select=major_id,relevance_weight,occupations(id,name,soc_code,median_salary,salary_year,outlook_percent,typical_education,annual_openings,projection_start_year,projection_end_year,work_experience,on_the_job_training)&order=relevance_weight.desc&limit=24`,
                { headers },
              ).then((r) => r.json());
              const seen = new Set(
                resolvedCareerRows
                  .map((row) => row?.occupations?.id)
                  .filter(Boolean),
              );
              const supplemental = [];
              for (const row of Array.isArray(relatedRows) ? relatedRows : []) {
                const occupationId = row?.occupations?.id;
                if (!occupationId || seen.has(occupationId)) continue;
                seen.add(occupationId);
                supplemental.push({ ...row, related_pathway: true });
                if (resolvedCareerRows.length + supplemental.length >= 8) break;
              }
              resolvedCareerRows = [...resolvedCareerRows, ...supplemental];
            }
          }
        } catch (error) {
          console.error("Unable to load related career pathways", error);
        }
      }
      setCareers(resolvedCareerRows);
      setColleges(Array.isArray(collegeRows) ? collegeRows : []);
      setTraits(Array.isArray(traitRows) ? traitRows : []);

      let alignedHomePrograms = [];
      if (scope?.mode === "home_institution" && scope?.institution_id) {
        try {
          const offeredRows = await fetch(
            `${SUPABASE_URL}/rest/v1/institution_majors?institution_id=eq.${scope.institution_id}&select=major_id,completions_total,award_levels,source_year&limit=500`,
            { headers },
          ).then((r) => r.json());
          const offeredIds = (Array.isArray(offeredRows) ? offeredRows : [])
            .map((row) => Number(row.major_id))
            .filter(Boolean);
          if (offeredIds.length) {
            const [majorRows, weightRows] = await Promise.all([
              fetch(
                `${SUPABASE_URL}/rest/v1/majors?id=in.(${offeredIds.join(",")})&select=id,name,cip_code&limit=500`,
                { headers },
              ).then((r) => r.json()),
              fetch(
                `${SUPABASE_URL}/rest/v1/major_trait_weights?major_id=in.(${[Number(major.major_id), ...offeredIds].join(",")})&select=major_id,trait_code,weight&limit=5000`,
                { headers },
              ).then((r) => r.json()),
            ]);
            const majorById = new Map(
              (Array.isArray(majorRows) ? majorRows : []).map((row) => [
                Number(row.id),
                row,
              ]),
            );
            const offeredById = new Map(
              (Array.isArray(offeredRows) ? offeredRows : []).map((row) => [
                Number(row.major_id),
                row,
              ]),
            );
            const vectors = new Map();
            for (const row of Array.isArray(weightRows) ? weightRows : []) {
              const id = Number(row.major_id);
              if (!vectors.has(id)) vectors.set(id, new Map());
              vectors.get(id).set(row.trait_code, Number(row.weight) || 0);
            }
            const selectedVector = vectors.get(Number(major.major_id)) || new Map();
            const cosine = (left, right) => {
              let dot = 0;
              let leftSq = 0;
              let rightSq = 0;
              for (const value of left.values()) leftSq += value * value;
              for (const value of right.values()) rightSq += value * value;
              for (const [key, value] of left.entries())
                dot += value * (right.get(key) || 0);
              return leftSq && rightSq
                ? dot / (Math.sqrt(leftSq) * Math.sqrt(rightSq))
                : 0;
            };
            const selectedMajorDetail = await fetch(
              `${SUPABASE_URL}/rest/v1/majors?id=eq.${major.major_id}&select=id,name,cip_code&limit=1`,
              { headers },
            ).then((r) => r.json());
            const selectedCip = String(selectedMajorDetail?.[0]?.cip_code || "");
            alignedHomePrograms = offeredIds
              .map((id) => {
                const detail = majorById.get(id);
                const evidence = offeredById.get(id);
                if (!detail) return null;
                const exact = id === Number(major.major_id);
                const sameCipFamily =
                  selectedCip &&
                  detail.cip_code &&
                  String(detail.cip_code).slice(0, 5) === selectedCip.slice(0, 5);
                const similarity = exact
                  ? 1
                  : cosine(selectedVector, vectors.get(id) || new Map());
                return {
                  ...detail,
                  ...evidence,
                  alignment_score: similarity,
                  alignment_label: exact
                    ? "Exact Match"
                    : sameCipFamily
                      ? "Related Academic Program"
                      : "Aligned Home Program",
                };
              })
              .filter((row) => row && (row.alignment_score >= 0.45 || row.alignment_label !== "Aligned Home Program"))
              .sort(
                (a, b) =>
                  Number(b.alignment_score) - Number(a.alignment_score) ||
                  Number(b.completions_total || 0) - Number(a.completions_total || 0),
              )
              .slice(0, 5);
            const transfer = offeredIds.map(id => ({...majorById.get(id), ...offeredById.get(id)}))
              .filter(row => row.id && /^24\.01/.test(String(row.cip_code || "")) && Array.isArray(row.award_levels) && row.award_levels.includes(3))
              .sort((a,b) => Number(b.completions_total || 0) - Number(a.completions_total || 0))[0];
            if (transfer && !alignedHomePrograms.some(row => row.id === transfer.id) && alignedHomePrograms.length < 5 && selectedCip && !selectedCip.startsWith("24.")) {
              alignedHomePrograms.push({...transfer, alignment_score: null, alignment_label: "General Transfer Option", transfer_target: major.major_name, transfer_targets: [...new Set([major.major_name, ...assessmentMajors.slice(0, 10).map(row => row.major_name)].filter(Boolean))]});
            }
          }
        } catch (error) {
          console.error("Unable to load aligned home-institution programs", error);
        }
      }
      setHomePrograms(alignedHomePrograms);
      setStateFilter("ALL");
      setCollegeType("ALL");
    } finally {
      setBusy(false);
    }
  }
  async function loadFavorites(current = session) {
    try {
      const headers = {
        ...baseHeaders,
        Authorization: `Bearer ${current.access_token}`,
      };
      const rows = await fetch(
        `${SUPABASE_URL}/rest/v1/user_major_favorites?user_id=eq.${current.user.id}&select=major_id`,
        { headers },
      ).then((r) => r.json());
      setFavorites(new Set((rows || []).map((r) => r.major_id)));
    } catch {}
  }
  async function toggleFavorite(id) {
    const next = new Set(favorites);
    if (favorites.has(id)) {
      await api(
        `/rest/v1/user_major_favorites?user_id=eq.${session.user.id}&major_id=eq.${id}`,
        { method: "DELETE" },
      );
      next.delete(id);
    } else {
      await api("/rest/v1/user_major_favorites", {
        method: "POST",
        body: JSON.stringify({ user_id: session.user.id, major_id: id }),
      });
      next.add(id);
    }
    setFavorites(next);
  }
  async function emailResults(id = attemptId, silent = false) {
    if (!id) return null;
    try {
      const response = await fetch(
        `${SUPABASE_URL}/functions/v1/send-results-email`,
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ attempt_id: id }),
        },
      );
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.error || "Unable to email results");
      if (!silent)
        setNotice(
          body.sent
            ? "Your CompassU roadmap has been sent. Check your inbox and keep exploring your direction."
            : body.message || "Email delivery is not configured yet.",
        );
      return body;
    } catch (error) {
      if (!silent) setNotice(error.message);
      return null;
    }
  }
  async function downloadPdf() {
    if (!matches.length) return;
    try {
      await generateCompassUPdf({
        matches,
        selectedMajor,
        traits,
        careers,
        colleges: filteredColleges,
        homePrograms,
        recommendationScope,
        session,
      });
    } catch (error) {
      console.error("CompassU PDF generation failed", error);
      window.print();
    }
  }
  useEffect(() => {
    const stored = getSession();
    if (stored) {
      refreshCompassUSession(stored)
        .then((current) => {
          setSession(current);
          setView("dashboard");
          loadRecommendationScope(current).then((scope) =>
            loadResults(current, scope),
          );
          loadFavorites(current);
        })
        .catch((error) => {
          setSession(null);
          setAuthMode("login");
          setView("auth");
          setMessage(error.message);
        });
    }
  }, []);
  const collegeDisplayLimit = recommendationScope.mode === "open" ? 5 : 12;
  const filteredColleges = useMemo(
    () =>
      colleges.filter(
        (c) =>
          (stateFilter === "ALL" || c.institutions?.state === stateFilter) &&
          (collegeType === "ALL" ||
            institutionType(c.institutions) === collegeType ||
            (collegeType === "community" && isPublicAssociateOption(c))),
      ),
    [colleges, stateFilter, collegeType],
  );
  useEffect(() => {
    if (collegeType !== "community" || recommendationScope.mode !== "open" ||
        !session?.access_token || transferColleges !== null) return;
    let cancelled = false;
    setTransferStatus("loading");
    const headers = { ...baseHeaders, Authorization: `Bearer ${session.access_token}` };
    Promise.all([
      loadCollegeDestinations(
        `${SUPABASE_URL}/rest/v1/institution_majors?select=completions_total,award_levels,source_year,majors!inner(id,name,cip_code),institutions(id,name,city,state,website,sector,highest_award_level)&majors.cip_code=like.24.01*&award_levels=cs.%5B3%5D&order=completions_total.desc.nullslast,institution_id.asc,major_id.asc`,
        headers,
      ),
      loadCollegeDestinations(
        `${SUPABASE_URL}/rest/v1/institutions?select=id,name,city,state,website,sector,highest_award_level,institution_majors!inner(award_levels)&sector=in.(1,4)&institution_majors.award_levels=cs.%5B3%5D&institution_majors.limit=1&order=name.asc,id.asc`,
        headers,
      ),
    ]).then(([generalRows, institutions]) => {
      if (cancelled) return;
      const communityFirst = (a, b) =>
        Number(institutionType(b.institutions) === "community") - Number(institutionType(a.institutions) === "community");
      const general = generalRows.filter(isPublicAssociateOption)
        .map((row) => ({ ...row, transfer_starting_point: true }))
        .sort(communityFirst);
      const associate = institutions.map((inst) => ({
        institutions: inst,
        award_levels: inst.institution_majors?.[0]?.award_levels || [],
        transfer_starting_point: true,
        associate_starting_point: true,
      })).filter(isPublicAssociateOption).sort(communityFirst);
      setTransferColleges([...general, ...associate]);
      setTransferStatus("ready");
    }).catch((error) => {
      if (cancelled) return;
      console.error("Unable to load transfer starting points", error);
      setTransferStatus("error");
    });
    return () => { cancelled = true; };
  }, [collegeType, recommendationScope.mode, session?.access_token, transferColleges]);
  const displayedColleges = useMemo(
    () => addTransferStartingPoints(filteredColleges, transferColleges || [], stateFilter, collegeType, recommendationScope.mode),
    [filteredColleges, transferColleges, stateFilter, collegeType, recommendationScope.mode],
  );
  const states = useMemo(
    () =>
      [
        ...new Set([
          ...["AK","AL","AR","AZ","CA","CO","CT","DC","DE","FL","GA","HI","IA","ID","IL","IN","KS","KY","LA","MA","MD","ME","MI","MN","MO","MS","MT","NC","ND","NE","NH","NJ","NM","NV","NY","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VA","VT","WA","WI","WV","WY"],
          ...colleges.map((c) => c.institutions?.state).filter(Boolean),
        ]),
      ].sort(),
    [colleges],
  );
  const progress = questions.length
    ? Math.round(((questionIndex + 1) / questions.length) * 100)
    : 0;
  if (view === "landing")
    return (
      <div className="shell">
        <Nav
          session={session}
          onLogin={() => {
            setView("auth");
            setAuthMode("login");
          }}
          onStart={() => {
            setView("auth");
            setAuthMode("signup");
          }}
        />
        <main className="hero">
          <div>
            <span className="eyebrow">College & Career Discovery</span>
            <h1>Find your true north. Chart a future that fits.</h1>
            <p>
              CompassU transforms who you are into a personalized roadmap for
              where you can go—connecting your interests, strengths,
              personality, and values to majors, careers, salaries, and
              colleges.
            </p>
            <div className="navActions">
              <button
                className="btn ghost"
                onClick={() => {
                  setView("auth");
                  setAuthMode("login");
                }}
              >
                Continue My Journey
              </button>
            </div>
          </div>
          <div className="heroCard">
            <h2>Your CompassU Roadmap</h2>
            <div className="mini">
              <b>Find Your Heading</b>
              <div style={{ fontSize: 25, marginTop: 6 }}>
                Discover majors aligned with who you are
              </div>
            </div>
            <div className="mini">
              <b>Explore Career Waypoints</b>
              <div>Compare pay, growth, openings, and education</div>
            </div>
            <div className="mini">
              <b>Choose Your Destination</b>
              <div>Find colleges offering programs on your path</div>
            </div>
          </div>
        </main>
        <section className="features">
          <Feature
            b="Know yourself"
            t="80 questions across six dimensions reveal the signals that shape your best-fit paths."
          />
          <Feature
            b="See your direction"
            t="Major matches turn your personal profile into clear, ranked possibilities."
          />
          <Feature
            b="Explore the horizon"
            t="Federal career data helps you see where each path may lead in the real world."
          />
          <Feature
            b="Choose your destination"
            t="College Finder connects your direction to thousands of institutions and programs."
          />
        </section>
      </div>
    );
  if (view === "auth")
    return (
      <div>
        <Nav onStart={() => setView("landing")} />
        <div className="center">
          <div className="panel">
            <div className="tabs">
              <button
                className={`btn ${authMode === "signup" ? "primary" : "ghost"}`}
                onClick={() => {
                  setAuthMode("signup");
                  setMessage("");
                }}
              >
                Create account
              </button>
              <button
                className={`btn ${authMode === "login" ? "primary" : "ghost"}`}
                onClick={() => {
                  setAuthMode("login");
                  setMessage("");
                }}
              >
                Log in
              </button>
            </div>
            <h2>
              {authMode === "signup"
                ? "Start your CompassU journey"
                : "Welcome back, explorer"}
            </h2>
            <p className="muted">
              Your future has many possible paths. CompassU helps you find the
              ones worth exploring first.
            </p>
            {authMode === "signup" && (
              <div className="two">
                <Field
                  label="First name"
                  value={form.first_name}
                  onChange={(v) => setForm({ ...form, first_name: v })}
                />
                <Field
                  label="Last name"
                  value={form.last_name}
                  onChange={(v) => setForm({ ...form, last_name: v })}
                />
              </div>
            )}
            <Field
              label="Email"
              type="email"
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
            />
            <Field
              label="Password"
              type="password"
              value={form.password}
              onChange={(v) => setForm({ ...form, password: v })}
            />
            {authMode === "login" && (
              <div
                style={{ textAlign: "right", marginTop: -6, marginBottom: 14 }}
              >
                <a
                  href="/forgot-password"
                  style={{
                    fontWeight: 800,
                    color: "#2f6df6",
                    textDecoration: "none",
                  }}
                >
                  Forgot password?
                </a>
              </div>
            )}
            {message && (
              <div
                className={
                  message.startsWith("Account created") ? "success" : "error"
                }
              >
                {message}
              </div>
            )}
            <button
              className="btn primary wide"
              disabled={busy}
              onClick={authMode === "signup" ? signup : login}
            >
              {busy
                ? "Working…"
                : authMode === "signup"
                  ? "Begin My Journey"
                  : "Return to My Roadmap"}
            </button>
          </div>
        </div>
      </div>
    );
  if (view === "assessment") {
    const q = questions[questionIndex];
    return (
      <div>
        <Nav session={session} onLogout={logout} />
        <div className="assessment">
          <div className="topbar">
            <div>
              <b>Charting Your Compass</b>
              <div className="muted small">
                {progress}% complete · every answer sharpens your direction ·
                saved automatically
              </div>
            </div>
            <span className="tag">{q?.dimension?.replaceAll("_", " ")}</span>
          </div>
          <div className="progressWrap">
            <div className="progress" style={{ width: `${progress}%` }} />
          </div>
          {q && (
            <div className="qCard">
              <div className="qnum">Question {q.question_number} of {questions.length}</div>
              <div className="question">{q.question_text}</div>
              <div className="choices">
                {choices.map((label, index) => (
                  <button
                    key={label}
                    className={`choice ${answers[q.id] === index + 1 ? "selected" : ""}`}
                    disabled={savingAnswer || busy}
                    onClick={() => answer(index + 1)}
                  >
                    <b>{index + 1}</b> &nbsp; {label}
                  </button>
                ))}
              </div>
              <div className="row">
                <button
                  className="btn ghost"
                  disabled={questionIndex === 0 || savingAnswer || busy}
                  onClick={() => { if (!answerLock.current) setQuestionIndex(Math.max(0, questionIndex - 1)); }}
                >
                  Back
                </button>
                {questionIndex < questions.length - 1 ? (
                  <button
                    className="btn ghost"
                    disabled={!hasAnswer(q.id) || savingAnswer || busy}
                    onClick={() => { if (!answerLock.current && hasAnswer(q.id)) setQuestionIndex(Math.min(questionIndex + 1, questions.length - 1)); }}
                  >
                    Next
                  </button>
                ) : (
                  <button
                    className="btn primary"
                    disabled={busy || savingAnswer || !hasAnswer(q.id)}
                    onClick={finishAssessment}
                  >
                    {busy ? "Charting…" : "Reveal My Roadmap"}
                  </button>
                )}
              </div>
            </div>
          )}
          {message && <div className="error mt">{message}</div>}
        </div>
      </div>
    );
  }
  return (
    <div>
      <Nav session={session} onLogout={logout} />
      <div className="dashboard">
        <div className="topbar dashboardHead">
          <div>
            <h1>Your CompassU Roadmap</h1>
            <div className="muted">
              Your direction is personal. Explore the paths, compare the
              possibilities, and choose your next waypoint.
            </div>
          </div>
          <div className="actionBar">
            <button
              className="btn ghost"
              disabled={!matches.length}
              onClick={() => emailResults()}
            >
              Email My Roadmap
            </button>
            <button
              className="btn ghost"
              disabled={!matches.length}
              onClick={downloadPdf}
            >
              Download Roadmap
            </button>
            <button className="btn primary" onClick={startAssessment}>
              {matches.length ? "Recalibrate My Compass" : "Start Assessment"}
            </button>
          </div>
        </div>
        {notice && <div className="notice">{notice}</div>}
        {matches.length ? (
          <>
            {compare.length > 0 && (
              <div className="compareCard">
                <div className="topbar">
                  <div>
                    <b>Compare Possible Paths</b>
                    <div className="small muted">
                      Select up to 3 majors and see which direction feels
                      strongest.
                    </div>
                  </div>
                  <button
                    className="btn tiny ghost"
                    onClick={() => setCompare([])}
                  >
                    Clear
                  </button>
                </div>
                <div className="compareGrid">
                  {compare.map((m) => (
                    <div className="compareItem" key={m.major_id}>
                      <span className="score">
                        {Number(m.match_score).toFixed(0)}%
                      </span>
                      <b>{m.major_name}</b>
                      <button
                        className="textBtn"
                        onClick={() => exploreMajor(m)}
                      >
                        Explore Path
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="grid">
              <div className="card">
                <div className="sectionTitle">Your Strongest Directions</div>
                {matches.map((m) => (
                  <div
                    className={`match ${selectedMajor?.major_id === m.major_id ? "activeMatch" : ""}`}
                    key={m.major_id}
                  >
                    <button
                      className="matchMain"
                      onClick={() => exploreMajor(m)}
                    >
                      <div className="rank">{m.rank}</div>
                      <div>
                        <b>{m.major_name}</b>
                        <div className="muted small">
                          See why it fits, where it can lead, and where you can
                          study it
                        </div>
                      </div>
                      <div className="score">
                        {Number(m.match_score).toFixed(0)}%
                      </div>
                    </button>
                    <div className="matchTools">
                      <button
                        title="Save favorite"
                        className={`iconBtn ${favorites.has(m.major_id) ? "saved" : ""}`}
                        onClick={() => toggleFavorite(m.major_id)}
                      >
                        {favorites.has(m.major_id) ? "★" : "☆"}
                      </button>
                      <button
                        className={`chip ${compare.some((x) => x.major_id === m.major_id) ? "chipOn" : ""}`}
                        onClick={() =>
                          setCompare((items) =>
                            items.some((x) => x.major_id === m.major_id)
                              ? items.filter((x) => x.major_id !== m.major_id)
                              : items.length < 3
                                ? [...items, m]
                                : items,
                          )
                        }
                      >
                        Compare
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="detailStack">
                {selectedMajor && (
                  <div className="card">
                    <div className="sectionTitle">
                      Why This Path Points North
                    </div>
                    <h2 className="majorTitle">
                      {selectedMajor.major_name}{" "}
                      <span>
                        {Number(selectedMajor.match_score).toFixed(0)}%
                      </span>
                    </h2>
                    <p className="muted small">
                      This alignment reflects the traits most important to this
                      field—not just a broad career category.
                    </p>
                    {traits.length > 0 && (
                      <p className="small">
                        Your strongest measured alignment signals for this path are{" "}
                        {traits
                          .slice(0, 3)
                          .map(
                            (t) =>
                              `${t.trait_name} (${Number(t.user_score).toFixed(0)}%)`,
                          )
                          .join(", ")}
                        . These are the assessment dimensions contributing most
                        strongly to this recommendation.
                      </p>
                    )}
                    <div className="traitList">
                      {traits.slice(0, 6).map((t) => (
                        <div className="trait" key={t.trait_code}>
                          <div className="topbar">
                            <b>{t.trait_name}</b>
                            <span>{Number(t.user_score).toFixed(0)}%</span>
                          </div>
                          <div className="traitTrack">
                            <div
                              style={{
                                width: `${Math.min(100, Number(t.user_score))}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div className="card">
                  <div className="sectionTitle">Career Waypoints</div>
                  <form className="jobSearchHead" onSubmit={(event) => {
                    event.preventDefault();
                    const location = jobLocation.trim();
                    setOpeningsSearch(location ? { location } : null);
                  }}>
                    <div>
                      <b>See where this path is hiring now</b>
                      <div className="small muted">
                        Enter a U.S. city, state, or ZIP code to see state
                        projections. Use the links below to search live postings.
                      </div>
                    </div>
                    <div className="jobLocationControls">
                      <input
                        className="jobLocation"
                        aria-label="Job search location"
                        placeholder="City, state, or ZIP"
                        value={jobLocation}
                        onChange={(e) => setJobLocation(e.target.value)}
                      />
                      <button className="btn tiny primary" type="submit" disabled={!careers.length}>
                        Apply Location
                      </button>
                    </div>
                  </form>
                  <div className="small jobLocationStatus" role="status">
                    {openingsSearch && (currentOpenings?.message ||
                      (careers.length > 0 && `Loading state projections for ${openingsSearch.location}…`))}
                  </div>
                  {careers.length === 0 ? (
                    <div className="muted">
                      The federal CIP→SOC crosswalk does not provide a direct
                      occupation for this program. CompassU will not fabricate a
                      career link.
                    </div>
                  ) : (
                    careers.slice(0, 5).map((row) => {
                      const o = row.occupations || {},
                        open = openCareer === o.id;
                      const projection = currentOpenings?.projections.get(o.id);
                      return (
                        <div className="career" key={o.id}>
                          <button
                            className="interactiveRow careerToggle"
                            onClick={() => setOpenCareer(open ? null : o.id)}
                          >
                            <div className="topbar">
                              <div>
                                <b>{o.name}</b>
                                {row.related_pathway && (
                                  <span className="small muted">
                                    {" "}· Related career pathway
                                  </span>
                                )}
                                <div className="small muted">
                                  {money(o.median_salary)} median pay
                                  {o.outlook_percent != null
                                    ? ` · ${o.outlook_percent}% projected growth`
                                    : ""}
                                </div>
                                <div className="careerOverview">{getCareerDescription(o.name)}</div>
                              </div>
                              <span>{open ? "−" : "+"}</span>
                            </div>
                          </button>
                          {open && (
                            <div className="careerDetail">
                              <Metric
                                l="Typical education"
                                v={o.typical_education || "Unavailable"}
                              />
                              <Metric
                                l={projection
                                  ? `State projected annual openings — ${projection.area}`
                                  : "U.S. average annual openings"}
                                v={(projection?.annualOpenings ?? o.annual_openings) != null
                                  ? Number(projection?.annualOpenings ?? o.annual_openings).toLocaleString()
                                  : "Unavailable"}
                              />
                              <Metric
                                l="Projection period"
                                v={
                                  o.projection_start_year &&
                                  o.projection_end_year
                                    ? `${o.projection_start_year}–${o.projection_end_year}`
                                    : "Unavailable"
                                }
                              />
                              <Metric
                                l="On-the-job training"
                                v={o.on_the_job_training || "Unavailable"}
                              />
                            </div>
                          )}
                          <div className="jobLinks">
                            <a
                              className="jobLink"
                              href={jobUrl("indeed", o.name, jobLocation)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Search Indeed Jobs ↗
                            </a>
                            <a
                              className="jobLink"
                              href={jobUrl("linkedin", o.name, jobLocation)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Search LinkedIn Jobs ↗
                            </a>
                            <a
                              className="jobLink"
                              href={jobUrl("ziprecruiter", o.name, jobLocation)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Search ZipRecruiter ↗
                            </a>
                            <a
                              className="jobLink"
                              href={jobUrl("google", o.name, jobLocation)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Search Google Jobs ↗
                            </a>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div className="small muted jobDisclaimer">
                    {careerDescriptionNote} U.S. projections are from the Bureau of Labor
                    Statistics. State projections are from Projections Central.
                  </div>
                  <div className="small muted jobDisclaimer">
                    Job openings, salaries, and availability on third-party
                    sites change frequently. CompassU provides search links for
                    exploration and does not control or endorse individual
                    postings.
                  </div>
                </div>
                <div className="card">
                  <div className="topbar collegeHead">
                    <div className="sectionTitle noMargin">
                      College Destinations
                    </div>
                    {recommendationScope.mode === "open" && (
                      <div className="collegeFilters">
                        <select
                          className="select"
                          value={collegeType}
                          onChange={(e) => setCollegeType(e.target.value)}
                          aria-label="College type"
                        >
                          <option value="ALL">All colleges</option>
                          <option value="community">Community colleges & associate options</option>
                          <option value="four-year">
                            Four-year colleges & universities
                          </option>
                        </select>
                        <select
                          className="select"
                          value={stateFilter}
                          onChange={(e) => setStateFilter(e.target.value)}
                          aria-label="State"
                        >
                          <option value="ALL">All states</option>
                          {states.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  <div className="small muted mb">
                    {recommendationScope.mode === "home_institution"
                      ? `Programs are shown only for ${recommendationScope.institution || "your home institution"}, based on the institution associated with your CompassU account.`
                      : "Turn direction into destination. Filter between community colleges and four-year colleges and universities, then select an institution to visit its website. IPEDS evidence shows institutions that recently awarded credentials in this program."}
                  </div>
                  {collegeType === "community" && recommendationScope.mode === "open" && (
                    <div className="small muted mb" role="status">
                      {transferStatus === "loading" ? "Loading general transfer starting points…" :
                       transferStatus === "error" ? "Transfer starting points could not load. Refresh to try again; exact program matches remain available." :
                       "Exact program matches appear first, followed by general transfer programs and other public associate-degree starting points. Public colleges that also offer bachelor’s degrees are included when associate-degree evidence is available. Confirm major prerequisites, program availability, and transfer requirements with the college."}
                    </div>
                  )}
                  {displayedColleges.length === 0 && transferStatus === "loading" && collegeType === "community" ? (
                    <div className="small muted">Searching community college transfer options…</div>
                  ) : displayedColleges.length === 0 ? (
                    recommendationScope.mode === "home_institution" &&
                    recommendationScope.institution_website ? (
                      <div className="college">
                        <div>
                          <div className="collegeNameRow">
                            <b>{recommendationScope.institution || "Your Home Institution"}</b>
                            <span className="collegeTypeTag">Home Institution</span>
                          </div>
                          <div className="small muted">
                            Your CompassU account is associated with this institution.
                          </div>
                          <a
                            className="collegeLink"
                            href={normalizeWebsite(recommendationScope.institution_website)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Visit home institution website ↗
                          </a>
                          {homePrograms.length > 0 && (
                            <div style={{ marginTop: 16 }}>
                              <b>Programs at Your Home Institution</b>
                              <div className="small muted" style={{ marginTop: 4, marginBottom: 8 }}>
                                These programs offered by {recommendationScope.institution || "your home institution"} align most closely with your selected CompassU recommendation, {selectedMajor?.major_name || "this major"}.
                              </div>
                              {homePrograms.map((program) => (
                                <div
                                  key={program.id}
                                  className="small"
                                  style={{ marginTop: 8 }}
                                >
                                  <b>{program.name}</b>{" "}
                                  <span className="collegeTypeTag">
                                    {program.alignment_label}
                                  </span>
                                  {process.env.NEXT_PUBLIC_ACADEMIC_ROADMAPS_ENABLED === "true" && recommendationScope.mode === "home_institution" && recommendationScope.institution_id && <AcademicRoadmap key={String(recommendationScope.institution_id)+":"+String(program.id)} institutionId={recommendationScope.institution_id} institutionName={recommendationScope.institution} programId={program.id} programName={program.name} transferTarget={program.transfer_target} token={session?.access_token} />}
                                  {program.transfer_target && <div className="muted">Potential transfer toward {program.transfer_target}. Confirm prerequisites and transfer eligibility with an advisor.{program.transfer_targets?.length > 1 && <details><summary>Other assessment majors to explore for transfer</summary>{program.transfer_targets.filter(name => name !== program.transfer_target).join("; ")}</details>}</div>}
                                  {program.completions_total != null && (
                                    <div className="muted">
                                      {Number(program.completions_total).toLocaleString()} recent completions
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="muted small collegeEmpty">
                        {recommendationScope.configuration_error
                          ? "Your home institution is temporarily unavailable."
                          : recommendationScope.mode === "home_institution" &&
                              !recommendationScope.configured
                            ? "Your home institution is not yet linked to the CompassU college catalog."
                            : recommendationScope.mode === "home_institution"
                              ? `${recommendationScope.institution || "Your home institution"} does not appear to offer this program in the current IPEDS evidence.`
                              : stateFilter !== "ALL"
                                ? `No ${collegeType === "community" ? "community colleges" : collegeType === "four-year" ? "four-year colleges or universities" : "institutions"} in ${stateFilter} appear in the current program evidence for this major. Try another state or college type.`
                                : "No institutions in this category appear in the current program evidence. Try All colleges or another state."}
                      </div>
                    )
                  ) : (
                    displayedColleges.slice(0, collegeDisplayLimit).map((row) => {
                      const inst = row.institutions || {},
                        site = normalizeWebsite(inst.website),
                        type = institutionType(inst);
                      return (
                        <div className="college" key={inst.id}>
                          <div>
                            <div className="collegeNameRow">
                              <b>{inst.name}</b>
                              {type === "community" && (
                                <span className="collegeTypeTag">
                                  Community College
                                </span>
                              )}
                              {type === "four-year" && (
                                <span className="collegeTypeTag">
                                  {collegeType === "community" && isPublicAssociateOption(row) ? "Public Associate Degree Option" : "Four-Year"}
                                </span>
                              )}
                            </div>
                            <div className="small muted">
                              {[inst.city, inst.state]
                                .filter(Boolean)
                                .join(", ")}
                            </div>
                            {row.transfer_starting_point && (
                              <div className="small" style={{ marginTop: 8 }}>
                                <span className="collegeTypeTag">{row.associate_starting_point ? "Associate Degree Starting Point" : "General Transfer Starting Point"}</span>
                                <div className="muted" style={{ marginTop: 4 }}>
                                  {row.associate_starting_point ? "Associate-degree offerings are documented in the catalog. Ask an advisor about a suitable starting program and transfer options" : row.majors?.name || "General transfer degree"}. Confirm a pathway toward {selectedMajor?.major_name || "your recommended major"} with an advisor.
                                </div>
                              </div>
                            )}
                            {site && (
                              <a
                                className="collegeLink"
                                href={site}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Visit website ↗
                              </a>
                            )}
                            {recommendationScope.mode === "home_institution" &&
                              homePrograms.length > 0 && (
                                <div style={{ marginTop: 16 }}>
                                  <b>Programs at Your Home Institution</b>
                                  <div className="small muted" style={{ marginTop: 4, marginBottom: 8 }}>
                                    Programs offered here that align most closely with {selectedMajor?.major_name || "your selected CompassU recommendation"}.
                                  </div>
                                  {homePrograms.map((program) => (
                                    <div key={program.id} className="small" style={{ marginTop: 8 }}>
                                      <b>{program.name}</b>{" "}
                                      <span className="collegeTypeTag">{program.alignment_label}</span>
                                      {process.env.NEXT_PUBLIC_ACADEMIC_ROADMAPS_ENABLED === "true" && recommendationScope.mode === "home_institution" && recommendationScope.institution_id && <AcademicRoadmap key={String(recommendationScope.institution_id)+":"+String(program.id)} institutionId={recommendationScope.institution_id} institutionName={recommendationScope.institution} programId={program.id} programName={program.name} transferTarget={program.transfer_target} token={session?.access_token} />}
                                      {program.transfer_target && <div className="muted">Potential transfer toward {program.transfer_target}. Confirm prerequisites and transfer eligibility with an advisor.{program.transfer_targets?.length > 1 && <details><summary>Other assessment majors to explore for transfer</summary>{program.transfer_targets.filter(name => name !== program.transfer_target).join("; ")}</details>}</div>}
                                  {program.completions_total != null && (
                                        <div className="muted">
                                          {Number(program.completions_total).toLocaleString()} recent completions
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                          </div>
                          <div className="small collegeMeta">
                            {row.completions_total != null ? (
                              <>
                                <b>
                                  {Number(
                                    row.completions_total,
                                  ).toLocaleString()}
                                </b>
                                <span>{row.transfer_starting_point ? "Transfer-program completions" : "2024 completions"}</span>
                              </>
                            ) : (
                              <span>{row.associate_starting_point ? "Associate-degree evidence" : "Program evidence"}</span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  {displayedColleges.length > collegeDisplayLimit && (
                    <div className="muted small more">
                      Showing {collegeDisplayLimit} of {displayedColleges.length} destinations for
                      these filters.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="panel">
            <h2>Ready to find your true north?</h2>
            <p className="muted">
              Complete the 80-question assessment and turn what makes you unique
              into a personalized roadmap of majors, careers, salaries, and
              colleges.
            </p>
            <button className="btn primary" onClick={startAssessment}>
              Chart My Course
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
function Nav({ session, onLogin, onStart, onLogout }) {
  return (
    <nav className="nav">
      <button onClick={onStart} className="brand brandBtn">
        Compass<span>U</span>
      </button>
      <div className="navActions">
        {session ? (
          <button className="btn ghost" onClick={onLogout}>
            Log out
          </button>
        ) : (
          <>
            <button className="btn ghost" onClick={onLogin}>
              Student Log In
            </button>
            {previewDatabase && SUPABASE_URL === "https://duzvkurlylnjixlhvwfk.supabase.co" && (
              <a className="btn ghost" href="/institutional">Institutional Log In</a>
            )}
            <button className="btn primary" onClick={onStart}>
              Find My Direction
            </button>
          </>
        )}
      </div>
    </nav>
  );
}
function Field({ label, type = "text", value, onChange }) {
  return (
    <div className="field">
      <label>{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
function Feature({ b, t }) {
  return (
    <div className="feature">
      <b>{b}</b>
      <span className="muted">{t}</span>
    </div>
  );
}
function Metric({ l, v }) {
  return (
    <div className="metric">
      <span>{l}</span>
      <b>{v}</b>
    </div>
  );
}
