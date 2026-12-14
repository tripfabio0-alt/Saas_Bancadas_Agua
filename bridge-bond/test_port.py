import urllib.request
try:
    response = urllib.request.urlopen("http://localhost:3001", timeout=3)
    print("STATUS:", response.getcode())
    print("LENGTH:", len(response.read()))
except Exception as e:
    print("ERROR:", e)
