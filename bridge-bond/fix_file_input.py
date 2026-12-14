import sys

with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    c = f.read()

target = """    reader.readAsText(file.slice(0, 1024));
    e.target.value = ""; 
  };"""
replacement = """    reader.readAsText(file.slice(0, 1024));
  };"""

if target in c:
    c = c.replace(target, replacement)
    with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
        f.write(c)
    print("Fixed e.target.value clear in Op.tsx")
else:
    print("Could not find the target in Op.tsx")
