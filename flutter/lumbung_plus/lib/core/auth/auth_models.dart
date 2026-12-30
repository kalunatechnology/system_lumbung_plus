class UserUnitScope {
  final String id;
  final String unitId;
  final String unitName;
  final String? unitCode;
  final String roleId;
  final String roleCode;
  final String roleName;

  const UserUnitScope({
    required this.id,
    required this.unitId,
    required this.unitName,
    this.unitCode,
    required this.roleId,
    required this.roleCode,
    required this.roleName,
  });

  factory UserUnitScope.fromJson(Map<String, dynamic> json) {
    final unit = json['unit'] as Map<String, dynamic>? ?? {};
    final role = json['role'] as Map<String, dynamic>? ?? {};
    return UserUnitScope(
      id: (json['id'] ?? '').toString(),
      unitId: (json['unitId'] ?? unit['id'] ?? '').toString(),
      unitName: (unit['name'] ?? json['unitName'] ?? '-').toString(),
      unitCode: (unit['code'] ?? json['unitCode'])?.toString(),
      roleId: (json['roleId'] ?? role['id'] ?? '').toString(),
      roleCode: (role['code'] ?? json['roleCode'] ?? '').toString(),
      roleName: (role['name'] ?? json['roleName'] ?? '').toString(),
    );
  }
}

class AuthUser {
  final String id;
  final String name;
  final String email;
  final String? organizationId;
  final String? organizationName;
  final String roleCode;
  final String roleName;
  final String scopeLevel;
  final String? activeUnitId;
  final String? activeUnitName;
  final List<String> permissions;
  final List<UserUnitScope> unitScopes;

  const AuthUser({
    required this.id,
    required this.name,
    required this.email,
    this.organizationId,
    this.organizationName,
    required this.roleCode,
    required this.roleName,
    required this.scopeLevel,
    this.activeUnitId,
    this.activeUnitName,
    required this.permissions,
    required this.unitScopes,
  });

  factory AuthUser.fromJson(Map<String, dynamic> json) {
    final org = json['organization'] as Map<String, dynamic>?;
    final activeContext = json['activeContext'] as Map<String, dynamic>?;
    final roles = json['roles'] as List<dynamic>? ?? [];
    final primaryRole = roles.isNotEmpty && roles.first is Map
        ? roles.first as Map<String, dynamic>
        : <String, dynamic>{};

    final rawPerms = json['permissions'] as List<dynamic>? ?? [];
    final rawScopes = json['unitScopes'] as List<dynamic>? ?? [];

    return AuthUser(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? json['fullName'] ?? 'Pengguna').toString(),
      email: (json['email'] ?? '').toString(),
      organizationId: (json['organizationId'] ?? org?['id'])?.toString(),
      organizationName: (json['organizationName'] ?? org?['name'])?.toString(),
      roleCode: (activeContext?['roleCode'] ??
              json['roleCode'] ??
              json['role'] ??
              primaryRole['code'] ??
              'OPERATOR')
          .toString()
          .toUpperCase(),
      roleName: (activeContext?['roleName'] ??
              json['roleName'] ??
              primaryRole['name'] ??
              json['role'] ??
              'Pengguna')
          .toString(),
      scopeLevel: (activeContext?['scopeLevel'] ?? json['scopeLevel'] ?? 'UNIT')
          .toString()
          .toUpperCase(),
      activeUnitId: (activeContext?['unitId'] ?? json['unitId'])?.toString(),
      activeUnitName: (activeContext?['unitName'] ?? json['unitName'])?.toString(),
      permissions: rawPerms.map((e) => e.toString()).toList(),
      unitScopes: rawScopes
          .whereType<Map<String, dynamic>>()
          .map(UserUnitScope.fromJson)
          .toList(),
    );
  }

  bool hasPermission(String permission) {
    if (permissions.contains('*') || roleCode == 'SUPER_ADMIN' || roleCode == 'PLATFORM_OWNER') {
      return true;
    }
    return permissions.contains(permission);
  }
}
