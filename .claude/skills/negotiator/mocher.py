#!/usr/bin/env python3
"""Entry point of the Hebrew Marketplace seller's assistant. All logic is in mocher_lib."""
import os
import sys

sys.dont_write_bytecode = True
# `python3 -I` does not add the script's folder to sys.path, so add it here.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mocher_lib.cli import main  # noqa: E402

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
