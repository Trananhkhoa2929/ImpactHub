S=/private/tmp/claude-501/s/374271400403/scratchpad
cd $S/wn/server && NODE_ENV=production PORT=36060 DATABASE_URL=postgresql://postgres@127.0.0.1:55439/impacthub_load JWT_SECRET=local-load-test-only-secret-0123456789abcdef CLIENT_ORIGIN=http://127.0.0.1:36050 PUBLIC_API_URL=http://127.0.0.1:36050 nohup node src/server.js > $S/load/api.log 2>&1 &
echo $! > $S/load/api.pid
cd $S/wn/demo-ui && NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 IMPACTHUB_API_URL=http://127.0.0.1:36060 nohup node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 36050 > $S/load/web.log 2>&1 &
echo $! > $S/load/web.pid
