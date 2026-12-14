import re

with open(r'C:\Users\User\Downloads\tecnicon\erro_page.html', 'r', encoding='utf-8') as f:
    html = f.read()

html = re.sub(r'<template.*?</template>', '', html, flags=re.DOTALL)

inputs = re.findall(r'<input[^>]*type=[\"\'\s]*text[\"\'\s]*[^>]*>', html, re.IGNORECASE)

for i in inputs:
    print(i)
