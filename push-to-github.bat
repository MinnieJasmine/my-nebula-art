@echo off
echo 正在初始化 Git 仓库...
git init

echo 正在添加文件到暂存区...
git add index.html style.css main.js

echo 正在提交代码...
git commit -m "Initial commit"

echo 正在添加远程仓库...
git remote add origin https://github.com/MinnieJasmine/my-nebula-art.git

echo 正在设置主分支...
git branch -M main

echo 正在推送到 GitHub...
echo 注意：如果提示需要身份验证，请输入您的 GitHub 用户名和 Personal Access Token
git push -u origin main

pause

