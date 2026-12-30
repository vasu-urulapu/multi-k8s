#!/usr/bin/env bash
# Runs the whole app in its own local Kubernetes cluster. Your other clusters and kubectl settings are not touched.
#   scripts/local.sh up      build and start; then open https://localhost:8443
#   scripts/local.sh test    check the running app from the outside
#   scripts/local.sh kubectl get pods
#   scripts/local.sh down    delete the cluster and its data
set -euo pipefail
cd "$(dirname "$0")/.."
name=multi-k8s
export KUBECONFIG="${TMPDIR:-/tmp}/$name.kubeconfig"
url=https://localhost:8443

up() {
  kind get clusters 2>/dev/null | grep -qx "$name" || kind create cluster --name "$name" --config local/kind.yaml --kubeconfig "$KUBECONFIG"
  kind export kubeconfig --name "$name" --kubeconfig "$KUBECONFIG" --quiet

  local pids=() p
  for app in client server worker; do docker build -q -t "multi-$app:local" "$app" >/dev/null & pids+=($!); done
  for p in "${pids[@]}"; do wait "$p"; done
  kind load docker-image multi-client:local multi-server:local multi-worker:local --name "$name" --quiet

  # Made once per cluster and never written to the project.
  kubectl get secret pgpassword >/dev/null 2>&1 || kubectl create secret generic pgpassword --from-literal=PGPASSWORD="$(openssl rand -hex 24)"
  if ! kubectl get secret ingress-tls >/dev/null 2>&1; then
    local dir; dir=$(mktemp -d)
    openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 90 -subj /CN=localhost \
      -addext subjectAltName=DNS:localhost -keyout "$dir/key" -out "$dir/crt" 2>/dev/null
    kubectl create secret tls ingress-tls --key="$dir/key" --cert="$dir/crt"
    rm -r "$dir"
  fi
  kubectl apply -f local/traefik.yaml -f k8s/ >/dev/null
  kubectl rollout restart deployment client-deployment server-deployment worker-deployment >/dev/null # use the new images
  for d in postgres redis server worker client; do kubectl rollout status "deployment/$d-deployment" --timeout=180s; done
  kubectl -n traefik rollout status deployment/traefik --timeout=180s
  echo "ready: $url (your browser will warn that the certificate is self-made)"
}

check() { if [[ $2 == *"$3"* ]]; then echo "ok    $1"; else echo "FAIL  $1: got '$2'"; failed=1; fi; }

test_app() {
  failed=0
  local c=(curl -sk --max-time 10) post=(-X POST -H 'content-type: application/json')
  for _ in {1..30}; do [[ $("${c[@]}" -o /dev/null -w '%{http_code}' $url/api/values/all) == 200 ]] && break; sleep 1; done
  check "page loads" "$("${c[@]}" $url/)" '<div id="root">'
  check "page address opened directly" "$("${c[@]}" $url/otherpage)" '<div id="root">'
  check "index accepted" "$("${c[@]}" "${post[@]}" -d '{"index":"10"}' $url/api/values)" '"working":true'
  check "too high refused" "$("${c[@]}" "${post[@]}" -d '{"index":"41"}' -w '%{http_code}' $url/api/values)" 422
  local v=''; for _ in {1..20}; do v=$("${c[@]}" $url/api/values/current); [[ $v == *'"10":"89"'* ]] && break; sleep 0.5; done
  check "worker calculated it" "$v" '"10":"89"'
  check "saved in Postgres" "$("${c[@]}" $url/api/values/all)" '"number":10'
  return $failed
}

case "${1:-}" in
  up) up ;;
  test) test_app ;;
  kubectl) shift; kubectl "$@" ;;
  down) kind delete cluster --name "$name" --kubeconfig "$KUBECONFIG"; rm -f "$KUBECONFIG" ;;
  *) sed -n '2,6p' "$0"; exit 2 ;;
esac
