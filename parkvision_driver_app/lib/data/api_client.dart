import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

/// An error answer from the server: `{ "error": "<code>", "message": "<text>" }`.
class ApiException implements Exception {
  ApiException(this.status, this.code, this.message, [this.details = const []]);

  final int status;
  final String code;
  final String message;

  /// Per-field problems of a `validation_error`: `[{field, message}]`.
  final List<Map<String, dynamic>> details;

  @override
  String toString() => message;
}

/// The server could not be reached (offline, wrong address, server stopped).
class NetworkException implements Exception {
  const NetworkException();

  String get message => 'Cannot reach the server. Check your connection and try again.';

  @override
  String toString() => message;
}

/// The one place that talks to the back end (parkvision-api).
///
/// The address defaults to the computer running the emulator (Android) or
/// localhost (web, desktop). For a phone use
/// `flutter run --dart-define=API_URL=http://<computer-ip>:4000/api`.
class ApiClient {
  ApiClient({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;
  String? token;

  static String get baseUrl {
    const fromEnv = String.fromEnvironment('API_URL');
    if (fromEnv.isNotEmpty) return fromEnv;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:4000/api';
    }
    return 'http://localhost:4000/api';
  }

  Future<dynamic> get(String path) => _send('GET', path);
  Future<dynamic> post(String path, [Map<String, dynamic>? body]) => _send('POST', path, body);
  Future<dynamic> patch(String path, [Map<String, dynamic>? body]) => _send('PATCH', path, body);
  Future<dynamic> delete(String path, [Map<String, dynamic>? body]) => _send('DELETE', path, body);

  Future<dynamic> _send(String method, String path, [Map<String, dynamic>? body]) async {
    final request = http.Request(method, Uri.parse('$baseUrl$path'));
    request.headers['Accept'] = 'application/json';
    if (token != null) request.headers['Authorization'] = 'Bearer $token';
    if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    final http.Response response;
    try {
      response = await http.Response.fromStream(
          await _client.send(request).timeout(const Duration(seconds: 10)));
    } on Object {
      throw const NetworkException();
    }
    if (response.statusCode == 204 || response.body.isEmpty) return null;
    final data = jsonDecode(utf8.decode(response.bodyBytes));
    if (response.statusCode >= 400) {
      final map = data is Map<String, dynamic> ? data : <String, dynamic>{};
      throw ApiException(
        response.statusCode,
        (map['error'] ?? 'error').toString(),
        (map['message'] ?? 'Something went wrong.').toString(),
        [for (final d in (map['details'] as List? ?? const [])) Map<String, dynamic>.from(d as Map)],
      );
    }
    return data;
  }
}
