#!/usr/bin/env python
"""Django's command-line utility for administrative tasks."""
import os
import sys
from pathlib import Path


def _check_venv():
    """Print a helpful hint when invoked with global Python instead of backend/venv."""
    backend_dir = Path(__file__).resolve().parent
    venv_python = backend_dir / 'venv' / 'Scripts' / 'python.exe'
    in_venv = (
        hasattr(sys, 'real_prefix')
        or (hasattr(sys, 'base_prefix') and sys.base_prefix != sys.prefix)
    )
    if not in_venv and venv_python.exists():
        missing = []
        for mod in ('dotenv', 'rest_framework', 'rest_framework_simplejwt', 'corsheaders'):
            try:
                __import__(mod)
            except ImportError:
                missing.append(mod)
        if missing:
            print('\n[MediCore HMS] Virtual environment is not activated!')
            print(f'Missing packages in current Python ({sys.executable}): {", ".join(missing)}')
            print('\nRun the backend using the project venv instead:')
            print('  .\\venv\\Scripts\\activate')
            print(f'  python manage.py {" ".join(sys.argv[1:]) or "runserver"}')
            print('\nOr directly without activating:')
            print(f'  .\\venv\\Scripts\\python.exe manage.py {" ".join(sys.argv[1:]) or "runserver"}\n')
            sys.exit(1)


def main():
    """Run administrative tasks."""
    _check_venv()
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Couldn't import Django. Are you sure it's installed and "
            "available on your PYTHONPATH environment variable? Did you "
            "forget to activate a virtual environment?"
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == '__main__':
    main()
