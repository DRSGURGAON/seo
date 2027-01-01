#!/usr/bin/env bash
# GitHub Actions minutes used this month by the private website repo (free plan: 2,000 a month for all private repos).
# Each job is rounded up to a full minute, the way GitHub bills it. Needs `gh` with access to the repo.
#   bash scripts/actions-minutes.sh
set -euo pipefail
repo=DRSGURGAON/website
month=$(date -u +%Y-%m); day=$((10#$(date -u +%d))); days=$(date -u -d "$month-01 +1 month -1 day" +%d)
ids=""; page=1
while :; do
  got=$(gh api "repos/$repo/actions/runs?per_page=100&page=$page&created=%3E%3D$month-01" -q '.workflow_runs[].id')
  [ -n "$got" ] || break
  ids+="$got"$'\n'; page=$((page + 1))
done
used=$(printf '%s' "$ids" | xargs -r -P6 -I{} gh api "repos/$repo/actions/runs/{}/jobs?per_page=100" \
  -q '[.jobs[]|select(.completed_at and .started_at and (.steps|length)>0)|(((.completed_at|fromdate)-(.started_at|fromdate))/60|ceil)]|add // 0' \
  | awk '{s+=$1} END {print s+0}')
echo "$repo $month: $used minutes used by day $day, on course for $((used * 10#$days / day)) of 2000"
