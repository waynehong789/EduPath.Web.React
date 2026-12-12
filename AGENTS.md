# EduPath React — Codex guidance

EduPath is a multi-user Australian school learning and assessment platform, not a Ronald-only site. This repository owns React + TypeScript + Vite frontend only. See API repository `PROJECT_STATUS.md` for last reported project milestones; validate against current code.

- Maintain accessible, responsive student-friendly design.
- Use the Node.js API for all persisted attempts, scores and history; never treat browser storage as authoritative.
- Keep Cognito configuration in environment variables; never embed secrets.
- Access tokens must be handled using the existing auth integration, not logged or sent to external services.
- Do not distribute answer keys to the browser before test submission.
- Preserve linked Reading groups when adding question formats.
- Do not grant teacher/parent access based solely on a client-selected role; authorisation must be server-controlled.
- Run actual lint/type/build checks where available; report results and limitations.
