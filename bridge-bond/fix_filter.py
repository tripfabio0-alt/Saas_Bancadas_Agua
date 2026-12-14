import sys
f = open('server.js', 'r', encoding='utf-8')
text = f.read()
f.close()

old_text = '''    allResults.forEach(rowData => {
      const mn = String(rowData["Meter Number"] || "").toUpperCase();
      const idm = String(rowData["ID Mark"] || "").toUpperCase();
      
      if (!uniqueSerials.some(s => {
          const upperS = s.toUpperCase();
          return upperS === mn || upperS === idm;
      })) return;'''

new_text = '''    allResults.forEach(rowData => {
      const mn = String(rowData["Meter Number"] || "").toUpperCase();
      const idm = String(rowData["ID Mark"] || "").toUpperCase();
      const lacre = String(rowData["LACRE"] || "").toUpperCase();
      const codLacre = String(rowData["COD. LACRE"] || "").toUpperCase();
      
      if (!uniqueSerials.some(s => {
          const upperS = s.toUpperCase();
          return upperS === mn || upperS === idm || (lacre && upperS === lacre) || (codLacre && upperS === codLacre);
      })) return;'''

text = text.replace(old_text.replace('\n', '\r\n'), new_text.replace('\n', '\r\n'))
text = text.replace(old_text, new_text)

f = open('server.js', 'w', encoding='utf-8', newline='')
f.write(text)
f.close()
print("Done")
