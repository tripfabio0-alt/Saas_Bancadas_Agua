import subprocess
import os

try:
    print("Running npm run build...")
    result = subprocess.run(['npm.cmd', 'run', 'build'], capture_output=True, text=True, cwd=r'C:\Users\User\Documents\GitHub\Saas_Bancadas_Novo\bridge-bond')
    with open('build_output.txt', 'w', encoding='utf-8') as f:
        f.write("STDOUT:\n")
        f.write(result.stdout)
        f.write("\nSTDERR:\n")
        f.write(result.stderr)
        f.write("\nRETURN CODE: " + str(result.returncode))
    print("Build output saved to build_output.txt")
except Exception as e:
    with open('build_output.txt', 'w', encoding='utf-8') as f:
        f.write(str(e))
    print("Error running build.")
