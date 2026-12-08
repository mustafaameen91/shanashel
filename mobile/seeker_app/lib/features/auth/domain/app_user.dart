/// The signed-in user. Seekers are phone-only; agency staff carry [agencyId].
class AppUser {
  const AppUser({
    required this.id,
    required this.phone,
    required this.role,
    this.name,
    this.agencyId,
  });

  final String id;
  final String phone;
  final String role; // SEEKER | AGENCY_OWNER | AGENCY_AGENT | ADMIN
  final String? name;
  final String? agencyId;

  factory AppUser.fromJson(Map<String, dynamic> j) => AppUser(
    id: j['id'] as String,
    phone: j['phone'] as String,
    role: j['role'] as String,
    name: j['name'] as String?,
    agencyId: j['agencyId'] as String?,
  );
}
