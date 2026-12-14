import sys

with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    c = f.read()

target = """<React.Fragment key={op.op_num}>"""
replacement = """<Fragment key={op.op_num}>"""

target2 = """</React.Fragment>"""
replacement2 = """</Fragment>"""

if target in c:
    c = c.replace(target, replacement)
    c = c.replace(target2, replacement2)

# Also need to import Fragment
import_target = """import { useState, useMemo, useEffect } from "react";"""
import_replacement = """import { useState, useMemo, useEffect, Fragment } from "react";"""

if import_target in c:
    c = c.replace(import_target, import_replacement)

with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
    f.write(c)
    print("Fixed React.Fragment to Fragment")
