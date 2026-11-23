import fs from 'fs';
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const filesToBackup = [
  'server/models/Semester.js',
  'server/models/StudentEnrollment.js',
  'server/controllers/academic.controller.js',
  'server/routes/semester.routes.js',
  'server/routes/studentEnrollment.routes.js',
  'client/src/App.jsx',
  'client/src/pages/academic/AcademicManagement.jsx'
];

for (const file of filesToBackup) {
  if (fs.existsSync(file)) {
    const backupFile = `${file}.backup-${timestamp}`;
    fs.copyFileSync(file, backupFile);
    console.log(`Backed up: ${file} -> ${backupFile}`);
  }
}
