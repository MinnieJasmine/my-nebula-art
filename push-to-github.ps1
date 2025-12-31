Write-Host "正在初始化 Git 仓库..." -ForegroundColor Cyan
git init

Write-Host "正在添加文件到暂存区..." -ForegroundColor Cyan
git add index.html style.css main.js

Write-Host "正在提交代码..." -ForegroundColor Cyan
git commit -m "Initial commit"

Write-Host "正在添加远程仓库..." -ForegroundColor Cyan
git remote add origin https://github.com/MinnieJasmine/my-nebula-art.git

Write-Host "正在设置主分支..." -ForegroundColor Cyan
git branch -M main

Write-Host "正在推送到 GitHub..." -ForegroundColor Cyan
Write-Host "注意：如果提示需要身份验证，请输入您的 GitHub 用户名和 Personal Access Token" -ForegroundColor Yellow
git push -u origin main

Write-Host "完成！" -ForegroundColor Green
Read-Host "按 Enter 键退出"

