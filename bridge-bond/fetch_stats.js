fetch('http://localhost:3001/api/dashboard/stats?diarioData=24/08/2026')
  .then(res => res.json())
  .then(data => {
    console.log(Object.keys(data));
    console.log(data.modelsPerfMap);
  })
  .catch(console.error);
