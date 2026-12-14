import subprocess

try:
    result = subprocess.run(['node', '-c', 'server.js'], capture_output=True, text=True, check=True)
    print("server.js is OK.")
    print(result.stdout)
except subprocess.CalledProcessError as e:
    print("server.js SYNTAX ERROR:")
    print(e.stderr)

try:
    print("\nRunning Vite build check...")
    result = subprocess.run(['npm', 'run', 'build'], capture_output=True, text=True, check=True, shell=True)
    print("Build OK.")
except subprocess.CalledProcessError as e:
    print("Build ERROR:")
    print(e.stderr)
    print(e.stdout)
