DROP TABLE IF EXISTS documents;
DROP TABLE IF EXISTS profiles;
DROP TABLE IF EXISTS invitations;
DROP TABLE IF EXISTS family_members;
DROP TABLE IF EXISTS families;
DROP TABLE IF EXISTS push_subscriptions;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  password_hash TEXT NOT NULL,
  created_at TEXT
);

CREATE TABLE families (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT
);

CREATE TABLE family_members (
  user_id TEXT NOT NULL,
  family_id TEXT NOT NULL,
  role TEXT DEFAULT 'MEMBER',
  joined_at TEXT,
  PRIMARY KEY (user_id, family_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (family_id) REFERENCES families(id)
);

CREATE TABLE invitations (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL,
  email TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  status TEXT DEFAULT 'PENDING',
  expires_at TEXT NOT NULL,
  created_at TEXT,
  FOREIGN KEY (family_id) REFERENCES families(id)
);

CREATE TABLE profiles (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL,
  name TEXT NOT NULL,
  relation TEXT,
  created_at TEXT,
  FOREIGN KEY (family_id) REFERENCES families(id)
);

CREATE TABLE documents (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  title TEXT NOT NULL,
  doc_type TEXT,
  number TEXT,
  issue_date TEXT,
  expiration_date TEXT NOT NULL,
  days_before_notify INTEGER DEFAULT 30 NOT NULL,
  last_notified_at TEXT,
  notify_hour_local INTEGER,
  notify_timezone TEXT,
  created_at TEXT,
  updated_at TEXT,
  FOREIGN KEY (profile_id) REFERENCES profiles(id)
);

CREATE TABLE push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  fcm_token TEXT NOT NULL,
  platform TEXT,
  device_name TEXT,
  created_at TEXT,
  updated_at TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_members_user ON family_members(user_id);
CREATE INDEX idx_members_family ON family_members(family_id);
CREATE INDEX idx_invitations_code ON invitations(code);
CREATE INDEX idx_invitations_email ON invitations(email);
CREATE INDEX idx_profiles_family ON profiles(family_id);
CREATE INDEX idx_documents_profile ON documents(profile_id);
CREATE INDEX idx_documents_exp ON documents(expiration_date);
CREATE INDEX idx_push_user ON push_subscriptions(user_id);
CREATE INDEX idx_push_token ON push_subscriptions(fcm_token);
