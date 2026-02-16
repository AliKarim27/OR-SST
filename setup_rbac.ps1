# OR-SST RBAC Setup Script
# Run this script to set up authentication for the OR-SST system

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "OR-SST RBAC Setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if we're in the backend directory
if (-Not (Test-Path "manage.py")) {
    Write-Host "Error: manage.py not found!" -ForegroundColor Red
    Write-Host "Please run this script from the backend directory." -ForegroundColor Yellow
    Write-Host "Example: cd backend && ../setup_rbac.ps1" -ForegroundColor Yellow
    exit 1
}

# Step 1: Run migrations
Write-Host "[1/3] Running database migrations..." -ForegroundColor Yellow
python manage.py migrate

if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: Migration failed!" -ForegroundColor Red
    exit 1
}

Write-Host "Migrations completed successfully!" -ForegroundColor Green
Write-Host ""

# Step 2: Create admin user
Write-Host "[2/3] Creating admin user..." -ForegroundColor Yellow
python manage.py create_admin

if ($LASTEXITCODE -ne 0) {
    Write-Host "Note: Admin user might already exist." -ForegroundColor Yellow
}

Write-Host ""

# Step 3: Display next steps
Write-Host "[3/3] Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Next Steps:" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. Start the Django backend:" -ForegroundColor White
Write-Host "   python manage.py runserver" -ForegroundColor Gray
Write-Host ""
Write-Host "2. Default admin credentials:" -ForegroundColor White
Write-Host "   Username: admin" -ForegroundColor Gray
Write-Host "   Password: admin123" -ForegroundColor Gray
Write-Host ""
Write-Host "3. Login at:" -ForegroundColor White
Write-Host "   http://localhost:8000/api/auth/login/" -ForegroundColor Gray
Write-Host ""
Write-Host "4. IMPORTANT: Change the default password!" -ForegroundColor Yellow
Write-Host ""
Write-Host "For more information, see RBAC_SETUP.md" -ForegroundColor Cyan
Write-Host ""
