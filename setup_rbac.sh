#!/bin/bash
# OR-SST RBAC Setup Script
# Run this script to set up authentication for the OR-SST system

echo "========================================"
echo "OR-SST RBAC Setup"
echo "========================================"
echo ""

# Check if we're in the backend directory
if [ ! -f "manage.py" ]; then
    echo "Error: manage.py not found!"
    echo "Please run this script from the backend directory."
    echo "Example: cd backend && ../setup_rbac.sh"
    exit 1
fi

# Step 1: Run migrations
echo "[1/3] Running database migrations..."
python manage.py migrate

if [ $? -ne 0 ]; then
    echo "Error: Migration failed!"
    exit 1
fi

echo "Migrations completed successfully!"
echo ""

# Step 2: Create admin user
echo "[2/3] Creating admin user..."
python manage.py create_admin

echo ""

# Step 3: Display next steps
echo "[3/3] Setup complete!"
echo ""
echo "========================================"
echo "Next Steps:"
echo "========================================"
echo ""
echo "1. Start the Django backend:"
echo "   python manage.py runserver"
echo ""
echo "2. Default admin credentials:"
echo "   Username: admin"
echo "   Password: admin123"
echo ""
echo "3. Login at:"
echo "   http://localhost:8000/api/auth/login/"
echo ""
echo "4. IMPORTANT: Change the default password!"
echo ""
echo "For more information, see RBAC_SETUP.md"
echo ""
