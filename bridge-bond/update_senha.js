const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

const username = 'FABIO';
const newPassword = 'Luisa@2017';

db.serialize(() => {
  db.run("UPDATE usuarios SET password = ? WHERE UPPER(username) = ?", [newPassword, username.toUpperCase()], function(err) {
    if (err) {
      console.error("Erro ao atualizar senha:", err.message);
      return;
    }
    
    if (this.changes > 0) {
      console.log(`Senha do usuário ${username} atualizada com sucesso no banco local!`);
    } else {
      db.run("INSERT INTO usuarios (username, password, role, can_edit) VALUES (?, ?, 'ADMIN', 1)", [username.toUpperCase(), newPassword], (insertErr) => {
        if (insertErr) {
          console.error("Erro ao criar usuário:", insertErr.message);
        } else {
          console.log(`Usuário ${username} criado com a nova senha no banco local!`);
        }
      });
    }
  });
});

setTimeout(() => {
  db.close();
  console.log("Pressione qualquer tecla para fechar...");
}, 1000);
