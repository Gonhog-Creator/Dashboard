// PM2 process config for the closet server (DESKTOP-JB83GM2).
// Install as a Windows service so this survives reboots without login:
//   npm i -g pm2 pm2-windows-service
//   npm run build
//   pm2 start ecosystem.config.cjs
//   pm2 save
//   pm2-service-install   (elevated; creates "PM2" Windows service)
module.exports = {
  apps: [
    {
      name: "dashboard",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      env: {
        NODE_ENV: "production",
      },
      max_memory_restart: "1G",
      out_file: "logs/dashboard-out.log",
      error_file: "logs/dashboard-err.log",
      merge_logs: true,
      time: true,
    },
  ],
};
