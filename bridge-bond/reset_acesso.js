import sqlite3 from 'sqlite3';

const db = new sqlite3.Database('./database.sqlite');
db.run("INSERT OR REPLACE INTO usuarios (username, password, role, can_edit) VALUES ('FABIO', '12345678', 'USER', 1)", (err) => {
  if (err) {
    console.error('Erro ao resetar senha:', err);
  } else {
    console.log('----------------------------------------------------');
    console.log('Senha do usuario FABIO resetada para: 12345678');
    console.log('----------------------------------------------------');
  }
});
