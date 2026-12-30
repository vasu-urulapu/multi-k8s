# TEST DATA: weak on purpose. Nothing in the app uses this file.
import hashlib

from cryptography.hazmat.primitives.asymmetric import ec


def fingerprint(data: bytes) -> str:
    return hashlib.sha1(data).hexdigest()


def signing_key():
    return ec.generate_private_key(ec.SECP256R1())


def sign(key, data, hashes):
    return key.sign(data, ec.ECDSA(hashes.SHA256()))
