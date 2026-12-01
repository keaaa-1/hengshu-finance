#!/bin/sh
# 衡枢 IDC · 服务器 agent
# 用法：
#   curl -fsSL https://hengshu.ccwu.cc/agent.sh | sudo sh -s -- \
#     --token=YOUR_AGENT_TOKEN --url=https://hengshu.ccwu.cc
#
# 依赖：curl、jq、sh。只从衡枢财务系统拉取任务，不监听公网端口。
set -eu

TOKEN=""
BASE_URL="https://hengshu.ccwu.cc"
POLL_SECONDS="10"

for arg in "$@"; do
  case "$arg" in
    --token=*) TOKEN="${arg#--token=}" ;;
    --url=*) BASE_URL="${arg#--url=}" ;;
    --interval=*) POLL_SECONDS="${arg#--interval=}" ;;
    *) echo "未知参数: $arg" >&2; exit 2 ;;
  esac
done

if [ -z "$TOKEN" ]; then
  echo "缺少 --token=YOUR_AGENT_TOKEN" >&2
  exit 2
fi
if ! command -v curl >/dev/null 2>&1; then
  echo "需要安装 curl" >&2
  exit 2
fi
if ! command -v jq >/dev/null 2>&1; then
  echo "需要安装 jq（Debian/Ubuntu: apt install -y jq；Alpine: apk add jq）" >&2
  exit 2
fi

API="${BASE_URL%/}/api/agent"
echo "衡枢 agent 已启动：$API"

while true; do
  curl -fsS -X POST "$API/heartbeat" \
    -H "x-agent-token: $TOKEN" \
    -H "content-type: application/json" \
    -d '{"version":"1.0"}' >/dev/null 2>&1 || true

  TASKS="$(curl -fsS "$API/tasks" -H "x-agent-token: $TOKEN" 2>/dev/null || true)"
  if [ -n "$TASKS" ]; then
    echo "$TASKS" | jq -c '.tasks[]?' 2>/dev/null | while IFS= read -r task; do
      TASK_ID="$(echo "$task" | jq -r '.id')"
      TASK_TYPE="$(echo "$task" | jq -r '.type')"
      TASK_CMD="$(echo "$task" | jq -r '.command // ""')"
      echo "[task $TASK_ID] $TASK_TYPE ${TASK_CMD}"

      if [ "$TASK_TYPE" = "reboot" ]; then
        curl -fsS -X POST "$API/tasks/$TASK_ID/result" \
          -H "x-agent-token: $TOKEN" -H "content-type: application/json" \
          -d '{"status":"success","output":"reboot scheduled"}' >/dev/null 2>&1 || true
        if command -v sudo >/dev/null 2>&1; then sudo reboot || true; else reboot || true; fi
      elif [ "$TASK_TYPE" = "shutdown" ]; then
        curl -fsS -X POST "$API/tasks/$TASK_ID/result" \
          -H "x-agent-token: $TOKEN" -H "content-type: application/json" \
          -d '{"status":"success","output":"shutdown scheduled"}' >/dev/null 2>&1 || true
        if command -v sudo >/dev/null 2>&1; then sudo shutdown -h now || true; else shutdown -h now || true; fi
      elif [ "$TASK_TYPE" = "reinstall" ]; then
        if [ -x /opt/hengshu/reinstall.sh ]; then
          OUTPUT_FILE="$(mktemp)"
          if /opt/hengshu/reinstall.sh "$TASK_CMD" >"$OUTPUT_FILE" 2>&1; then RESULT="success"; else RESULT="failed"; fi
          OUTPUT="$(tail -c 4000 "$OUTPUT_FILE")"; rm -f "$OUTPUT_FILE"
          PAYLOAD="$(jq -n --arg status "$RESULT" --arg output "$OUTPUT" '{status:$status,output:$output}')"
          curl -fsS -X POST "$API/tasks/$TASK_ID/result" -H "x-agent-token: $TOKEN" -H "content-type: application/json" -d "$PAYLOAD" >/dev/null 2>&1 || true
        else
          curl -fsS -X POST "$API/tasks/$TASK_ID/result" -H "x-agent-token: $TOKEN" -H "content-type: application/json" -d '{"status":"failed","error":"未安装 /opt/hengshu/reinstall.sh"}' >/dev/null 2>&1 || true
        fi
      else
        OUTPUT_FILE="$(mktemp)"
        if sh -c "$TASK_CMD" >"$OUTPUT_FILE" 2>&1; then
          RESULT="success"
        else
          RESULT="failed"
        fi
        OUTPUT="$(tail -c 4000 "$OUTPUT_FILE")"
        rm -f "$OUTPUT_FILE"
        PAYLOAD="$(jq -n --arg status "$RESULT" --arg output "$OUTPUT" '{status:$status,output:$output}')"
        curl -fsS -X POST "$API/tasks/$TASK_ID/result" \
          -H "x-agent-token: $TOKEN" -H "content-type: application/json" \
          -d "$PAYLOAD" >/dev/null 2>&1 || true
      fi
    done
  fi

  sleep "$POLL_SECONDS"
done
