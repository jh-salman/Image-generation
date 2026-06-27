#!/usr/bin/env bash
# End-to-end demo of the Salon Booking System API.
# Registers a customer, lists services/staff, checks availability and books an appointment.
set -euo pipefail
BASE="${BASE:-http://localhost:3000}"

j() { node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{console.log(JSON.stringify(JSON.parse(d),null,2))}catch{console.log(d)}})'; }
field() { node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(($1)))"; }

echo "============================================================"
echo " SALON BOOKING SYSTEM - END TO END DEMO"
echo "============================================================"

echo; echo ">> Readiness check (PostgreSQL + Redis):"
curl -s "$BASE/health/ready" | j

echo; echo ">> Register new customer (demo@customer.test):"
REG=$(curl -s -X POST "$BASE/api/v1/auth/register" -H 'Content-Type: application/json' \
  -d '{"email":"demo@customer.test","password":"Password123","name":"Demo Customer","phone":"+1 555 0199"}')
echo "$REG" | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const j=JSON.parse(d);console.log(JSON.stringify({user:j.user,accessToken:j.tokens.accessToken.slice(0,24)+"..."},null,2))})'
TOKEN=$(echo "$REG" | field 'JSON.parse(d).tokens.accessToken')

echo; echo ">> Active services (served from Redis cache):"
curl -s "$BASE/api/v1/services?active=true" | field 'JSON.parse(d).data.map(s=>s.name+" ("+s.durationMinutes+"min, $"+(s.priceCents/100)+")").join("\n")'
SERVICE_ID=$(curl -s "$BASE/api/v1/services?active=true" | field 'JSON.parse(d).data.find(s=>s.name==="Haircut").id')
STAFF_ID=$(curl -s "$BASE/api/v1/staff" | field 'JSON.parse(d).data[0].id')

read -r DATE START <<<"$(node -e 'const d=new Date();d.setUTCDate(d.getUTCDate()+1);while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);d.setUTCHours(10,0,0,0);console.log(d.toISOString().slice(0,10),d.toISOString())')"

echo; echo ">> Availability for staff=$STAFF_ID service=Haircut on $DATE:"
curl -s "$BASE/api/v1/bookings/availability?staffId=$STAFF_ID&serviceId=$SERVICE_ID&date=$DATE" \
  | field '(()=>{const s=JSON.parse(d).data.slots;return `${s.length} open slots; first: ${s[0].startTime} -> ${s[0].endTime}`})()'

echo; echo ">> Book appointment at $START:"
curl -s -X POST "$BASE/api/v1/bookings" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d "{\"staffId\":\"$STAFF_ID\",\"serviceId\":\"$SERVICE_ID\",\"startTime\":\"$START\",\"notes\":\"First visit\"}" \
  | field '(()=>{const b=JSON.parse(d).data;return JSON.stringify({id:b.id,status:b.status,start:b.startTime,end:b.endTime,price:b.priceCents,service:b.service.name,staff:b.staff.user.name,customer:b.customer.name},null,2)})()'

echo; echo ">> Attempt to double-book the same slot (Redis lock + overlap guard -> expect 409):"
curl -s -o /dev/null -w "HTTP %{http_code}\n" -X POST "$BASE/api/v1/bookings" -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"staffId\":\"$STAFF_ID\",\"serviceId\":\"$SERVICE_ID\",\"startTime\":\"$START\"}"

echo; echo ">> Customer's bookings:"
curl -s "$BASE/api/v1/bookings" -H "Authorization: Bearer $TOKEN" \
  | field 'JSON.parse(d).data.map(b=>`${b.service.name} with ${b.staff.user.name} @ ${b.startTime} [${b.status}]`).join("\n")'

echo; echo "============================================================"
echo " DEMO COMPLETE"
echo "============================================================"
