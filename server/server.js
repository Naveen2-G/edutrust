import { loadProjectEnvironment } from './config/fabricConfig.js';

await loadProjectEnvironment();

const { default: app } = await import('./app.js');
const { connectDB } = await import('./config/db.js');
const { retryPendingAnchors } = await import('./services/academicRecordAnchoring.js');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    const retryAnchors = async () => {
      try {
        await retryPendingAnchors();
      } catch (error) {
        console.error(`[Blockchain Retry Error] ${error.message}`);
      }
    };
    await retryAnchors();
    setInterval(retryAnchors, 30000);
    app.listen(PORT, () => {
      console.log('=======================================================');
      console.log(`EduTrust Module 1 Server Running on Port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log('=======================================================');
    });
  } catch (error) {
    console.error(`[Startup Error] Unable to start server: ${error.message}`);
    process.exitCode = 1;
  }
};

startServer();
