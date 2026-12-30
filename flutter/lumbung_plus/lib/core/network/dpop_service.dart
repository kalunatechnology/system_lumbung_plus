import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:crypto/crypto.dart' as crypto_hash;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:pointycastle/export.dart';
import 'package:uuid/uuid.dart';

class _EcP256KeyData {
  final ECPrivateKey privateKey;
  final Uint8List xBytes;
  final Uint8List yBytes;

  _EcP256KeyData({
    required this.privateKey,
    required this.xBytes,
    required this.yBytes,
  });
}

/// Layanan DPoP (RFC 9449, ES256 / EC P-256) berbasis pure-Dart PointyCastle
/// agar berjalan konsisten di Android, iOS, Web, dan Desktop tanpa UnimplementedError.
class DpopService {
  static const String _keyStorageName = 'lumbung_dpop_ec_p256_jwk';
  final FlutterSecureStorage _storage;
  final ECDomainParameters _domainParams = ECDomainParameters('secp256r1');
  final Uuid _uuid = const Uuid();

  _EcP256KeyData? _cachedKeyPair;

  DpopService(this._storage);

  String _base64UrlNoPad(List<int> bytes) {
    return base64Url.encode(bytes).replaceAll('=', '');
  }

  List<int> _decodeBase64Url(String input) {
    final normalized = input.replaceAll('-', '+').replaceAll('_', '/');
    final padded = normalized.padRight((normalized.length + 3) ~/ 4 * 4, '=');
    return base64.decode(padded);
  }

  Uint8List _bigIntTo32Bytes(BigInt value) {
    final hex = value.toRadixString(16).padLeft(64, '0');
    final safeHex = hex.length > 64 ? hex.substring(hex.length - 64) : hex;
    final out = Uint8List(32);
    for (var i = 0; i < 32; i++) {
      out[i] = int.parse(safeHex.substring(i * 2, i * 2 + 2), radix: 16);
    }
    return out;
  }

  BigInt _bytesToBigInt(List<int> bytes) {
    final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return BigInt.parse(hex, radix: 16);
  }

  SecureRandom _createSecureRandom() {
    final secureRandom = FortunaRandom();
    final random = Random.secure();
    final seeds = List<int>.generate(32, (_) => random.nextInt(256));
    secureRandom.seed(KeyParameter(Uint8List.fromList(seeds)));
    return secureRandom;
  }

  Future<_EcP256KeyData> _getOrCreateKeyPair() async {
    if (_cachedKeyPair != null) return _cachedKeyPair!;

    final saved = await _storage.read(key: _keyStorageName);
    if (saved != null && saved.isNotEmpty) {
      try {
        final map = jsonDecode(saved) as Map<String, dynamic>;
        final d = _bytesToBigInt(_decodeBase64Url(map['d'] as String));
        final xBytes = Uint8List.fromList(_decodeBase64Url(map['x'] as String));
        final yBytes = Uint8List.fromList(_decodeBase64Url(map['y'] as String));
        final data = _EcP256KeyData(
          privateKey: ECPrivateKey(d, _domainParams),
          xBytes: xBytes.length == 32 ? xBytes : _bigIntTo32Bytes(_bytesToBigInt(xBytes)),
          yBytes: yBytes.length == 32 ? yBytes : _bigIntTo32Bytes(_bytesToBigInt(yBytes)),
        );
        _cachedKeyPair = data;
        return data;
      } catch (_) {
        // Jika korup, buat ulang pasangan kunci baru
      }
    }

    final keyGen = ECKeyGenerator()
      ..init(ParametersWithRandom(ECKeyGeneratorParameters(_domainParams), _createSecureRandom()));
    final pair = keyGen.generateKeyPair();
    final priv = pair.privateKey as ECPrivateKey;
    final pub = pair.publicKey as ECPublicKey;

    final dBytes = _bigIntTo32Bytes(priv.d!);
    final xBytes = _bigIntTo32Bytes(pub.Q!.x!.toBigInteger()!);
    final yBytes = _bigIntTo32Bytes(pub.Q!.y!.toBigInteger()!);

    final serialized = jsonEncode({
      'kty': 'EC',
      'crv': 'P-256',
      'd': _base64UrlNoPad(dBytes),
      'x': _base64UrlNoPad(xBytes),
      'y': _base64UrlNoPad(yBytes),
    });
    await _storage.write(key: _keyStorageName, value: serialized);

    final data = _EcP256KeyData(
      privateKey: priv,
      xBytes: xBytes,
      yBytes: yBytes,
    );
    _cachedKeyPair = data;
    return data;
  }

  /// Menghasilkan DPoP Proof JWT (typ: dpop+jwt, alg: ES256, IEEE P1363) sesuai backend/src/utils/dpop.js.
  Future<String> createProof({
    required String method,
    required Uri uri,
    String? accessToken,
  }) async {
    final keyData = await _getOrCreateKeyPair();

    final publicJwk = <String, dynamic>{
      'kty': 'EC',
      'crv': 'P-256',
      'x': _base64UrlNoPad(keyData.xBytes),
      'y': _base64UrlNoPad(keyData.yBytes),
    };

    final header = <String, dynamic>{
      'typ': 'dpop+jwt',
      'alg': 'ES256',
      'jwk': publicJwk,
    };

    // htu tanpa query string & fragment sesuai RFC 9449
    final cleanUri = Uri(
      scheme: uri.scheme,
      host: uri.host,
      port: uri.hasPort ? uri.port : null,
      path: uri.path,
    ).toString();

    final payload = <String, dynamic>{
      'jti': _uuid.v4(),
      'htm': method.toUpperCase(),
      'htu': cleanUri,
      'iat': DateTime.now().millisecondsSinceEpoch ~/ 1000,
    };

    if (accessToken != null && accessToken.isNotEmpty) {
      final digest = crypto_hash.sha256.convert(utf8.encode(accessToken)).bytes;
      payload['ath'] = _base64UrlNoPad(digest);
    }

    final headerB64 = _base64UrlNoPad(utf8.encode(jsonEncode(header)));
    final payloadB64 = _base64UrlNoPad(utf8.encode(jsonEncode(payload)));
    final signingInput = Uint8List.fromList(utf8.encode('$headerB64.$payloadB64'));

    // Deterministic ECDSA (RFC 6979) SHA-256 + IEEE P1363 (64-byte r||s)
    final signer = ECDSASigner(SHA256Digest(), HMac(SHA256Digest(), 64));
    signer.init(true, PrivateKeyParameter<ECPrivateKey>(keyData.privateKey));
    final sig = signer.generateSignature(signingInput) as ECSignature;

    var s = sig.s;
    final halfN = _domainParams.n >> 1;
    if (s > halfN) {
      s = _domainParams.n - s;
    }

    final rawSig = Uint8List(64);
    rawSig.setRange(0, 32, _bigIntTo32Bytes(sig.r));
    rawSig.setRange(32, 64, _bigIntTo32Bytes(s));

    final sigB64 = _base64UrlNoPad(rawSig);
    return '$headerB64.$payloadB64.$sigB64';
  }

  /// Hapus kunci DPoP saat reset perangkat / logout penuh jika diperlukan.
  Future<void> clearKey() async {
    _cachedKeyPair = null;
    await _storage.delete(key: _keyStorageName);
  }
}
