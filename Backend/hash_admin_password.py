import getpass
import hashlib
import secrets


ITERATIONS = 600_000


def main():
    password = getpass.getpass("Admin password: ")
    if not password:
        raise SystemExit("Password cannot be empty.")

    salt = secrets.token_bytes(16)
    password_hash = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        ITERATIONS,
    ).hex()
    print(f"ADMIN_PASSWORD_HASH=pbkdf2_sha256${ITERATIONS}${salt.hex()}${password_hash}")


if __name__ == "__main__":
    main()
