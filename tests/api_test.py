"""API privacy tests against the running app. Uses only the Python standard library."""
import http.cookiejar
import json
import secrets
import sys
import time
import urllib.error
import urllib.request

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8088") + "/api/v1"


MAIL = "http://mailpit:8025/api/v1"


def mail_token(email, purpose):
    for _ in range(10):
        time.sleep(1)
        with urllib.request.urlopen(f"{MAIL}/search?query=to:{email}", timeout=10) as response:
            messages = json.load(response)["messages"]
        for message in messages:
            with urllib.request.urlopen(f"{MAIL}/message/{message['ID']}", timeout=10) as response:
                text = json.load(response)["Text"]
            if f"#{purpose}=" in text:
                return text.split(f"#{purpose}=")[1].split()[0]
    return "missing"


class Client:
    def __init__(self):
        jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

    def call(self, method, path, body=None, csrf=True):
        headers = {"Content-Type": "application/json"}
        if csrf and method != "GET":
            headers["X-CSRF-TOKEN"] = self.call("GET", "/auth/csrf")[1]["token"]
        data = None if body is None else json.dumps(body).encode()
        for _ in range(5):
            time.sleep(0.7)  # stay under the Nginx request limit
            request = urllib.request.Request(BASE + path, data, headers, method=method)
            try:
                with self.opener.open(request, timeout=15) as response:
                    text = response.read()
                    return response.status, json.loads(text) if text else None
            except urllib.error.HTTPError as error:
                if error.code not in (429, 503):
                    return error.code, None
                time.sleep(7)
        return 503, None


failures = []


def check(name, passed):
    print(("PASS " if passed else "FAIL ") + name)
    if not passed:
        failures.append(name)


def new_user():
    client = Client()
    email = f"test-{secrets.token_hex(6)}@example.com"
    password = secrets.token_urlsafe(18)
    check("register", client.call("POST", "/auth/register",
          {"email": email, "password": password, "displayName": "API Test",
           "acceptedPrivacy": True})[0] == 201)
    credentials = {"email": email, "password": password}
    check("unverified account cannot sign in", client.call("POST", "/auth/login", credentials)[0] != 200)
    token = {"token": mail_token(email, "verify")}
    check("emailed link verifies the account", client.call("POST", "/auth/verify", token)[0] == 204)
    check("verify link works only once", client.call("POST", "/auth/verify", token)[0] == 400)
    check("login", client.call("POST", "/auth/login",
          {"email": email, "password": password})[0] == 200)
    client.email, client.password = email, password
    return client


anonymous = Client()
check("anonymous cannot read a diary", anonymous.call("GET", "/diary")[0] in (401, 403))
check("public demo API is closed", anonymous.call("GET", "/demo/entries")[0] in (401, 403))

check("registration without consent is refused", anonymous.call("POST", "/auth/register",
      {"email": f"no-{secrets.token_hex(6)}@example.com", "password": secrets.token_urlsafe(18),
       "displayName": "No Consent", "acceptedPrivacy": False})[0] == 400)

a, b = new_user(), new_user()
entry = {"kind": "symptom", "title": "Abdominal pain", "severity": 4,
         "notes": "test", "occurredAt": "2026-12-01T10:00:00Z"}

check("post without CSRF token is refused", a.call("POST", "/diary", entry, csrf=False)[0] == 403)
status, created = a.call("POST", "/diary", entry)
check("A can create an entry", status == 201)

if created:
    path = "/diary/" + created["id"]
    changed = dict(entry, severity=6)
    status, updated = a.call("PUT", path, changed)
    check("A can edit the entry", status == 200 and updated["severity"] == 6)
    check("B cannot edit A's entry", b.call("PUT", path, entry)[0] == 404)
    check("B cannot see A's entry", b.call("GET", "/diary") == (200, []))
    check("B cannot delete A's entry", b.call("DELETE", path)[0] == 404)
    check("A still has the entry", [e["id"] for e in a.call("GET", "/diary")[1]] == [created["id"]])
    status, result = b.call("GET", "/analytics/patterns")
    check("B's analytics exclude A's data", status == 200 and result["days"] == [])
    check("A can delete the entry", a.call("DELETE", path)[0] == 204)

a.call("POST", "/diary", entry)
check("wrong password cannot delete an account",
      a.call("POST", "/auth/delete-account", {"password": "wrong-password"})[0] == 400)
check("B can delete their account",
      b.call("POST", "/auth/delete-account", {"password": b.password})[0] == 204)
check("B is signed out", b.call("GET", "/auth/me")[0] in (401, 403))
check("B cannot sign in again",
      b.call("POST", "/auth/login", {"email": b.email, "password": b.password})[0] != 200)
check("A's entry is unaffected", len(a.call("GET", "/diary")[1]) == 1)
check("A can delete an account that has entries",
      a.call("POST", "/auth/delete-account", {"password": a.password})[0] == 204)
check("A is signed out", a.call("GET", "/auth/me")[0] in (401, 403))
a = new_user()
check("forgot does not reveal unknown emails",
      anonymous.call("POST", "/auth/forgot", {"email": "nobody@example.com"})[0] == 204)
check("forgot sends a link", anonymous.call("POST", "/auth/forgot", {"email": a.email})[0] == 204)
reset = {"token": mail_token(a.email, "reset"), "password": secrets.token_urlsafe(18)}
check("password can be reset", anonymous.call("POST", "/auth/reset", reset)[0] == 204)
check("reset link works only once", anonymous.call("POST", "/auth/reset", reset)[0] == 400)
check("old session is signed out", a.call("GET", "/diary")[0] in (401, 403))
check("old password is refused",
      a.call("POST", "/auth/login", {"email": a.email, "password": a.password})[0] != 200)
check("new password works",
      a.call("POST", "/auth/login", {"email": a.email, "password": reset["password"]})[0] == 200)
check("A can log out", a.call("POST", "/auth/logout")[0] == 204)
check("diary is closed after logout", a.call("GET", "/diary")[0] in (401, 403))

print(f"\n{len(failures)} failed" if failures else "\nAll checks passed")
sys.exit(1 if failures else 0)
