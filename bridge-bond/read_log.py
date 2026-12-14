import sys
try:
    with open("sync_debug.log", "r", encoding="utf-8") as f:
        lines = f.readlines()
        for line in lines[-50:]:
            print(line.strip())
except Exception as e:
    print(e)
