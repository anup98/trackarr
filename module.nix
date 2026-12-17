# NixOS module: the Trackarr server on a plain-HTTP LAN port, and a nightly database backup.
{ config, lib, pkgs, ... }:

let
  cfg = config.services.trackarr;
  db = "${cfg.dataDir}/trackarr.db";
in
{
  options.services.trackarr = {
    enable = lib.mkEnableOption "Trackarr";
    package = lib.mkOption { type = lib.types.package; description = "The Trackarr package."; };
    port = lib.mkOption { type = lib.types.port; default = 8075; description = "Port the server listens on."; };
    dataDir = lib.mkOption { type = lib.types.str; default = "/var/lib/trackarr"; description = "Holds trackarr.db and backups/."; };
    jellyfinUser = lib.mkOption { type = lib.types.str; description = "Jellyfin user whose watched status is read."; };
    jellyfinKeyFile = lib.mkOption { type = lib.types.path; description = "File holding only the Jellyfin API key."; };
    arrEnvFile = lib.mkOption { type = lib.types.path; description = "Env file with SONARR_API_KEY and RADARR_API_KEY (other lines are ignored)."; };
    openFirewallOn = lib.mkOption { type = lib.types.listOf lib.types.str; default = [ ]; description = "Interfaces to open the port on."; };
    keepBackupDays = lib.mkOption { type = lib.types.ints.positive; default = 30; description = "Days of nightly backups to keep."; };
  };

  config = lib.mkIf cfg.enable {
    users.users.trackarr = { isSystemUser = true; group = "trackarr"; home = cfg.dataDir; };
    users.groups.trackarr = { };
    systemd.tmpfiles.rules = [ "d ${cfg.dataDir} 0750 trackarr trackarr -" ];

    systemd.services.trackarr = {
      description = "Trackarr server";
      wantedBy = [ "multi-user.target" ];
      after = [ "network.target" "jellyfin.service" ];
      environment = {
        HOST = "0.0.0.0";
        PORT = toString cfg.port;
        TRACKARR_DB = db;
        JELLYFIN_USER = cfg.jellyfinUser;
      };
      serviceConfig = {
        ExecStart = lib.getExe cfg.package;
        # Root-only key files reach the service as credentials; the server reads them from $CREDENTIALS_DIRECTORY.
        LoadCredential = [ "jellyfin.key:${cfg.jellyfinKeyFile}" "stack.env:${cfg.arrEnvFile}" ];
        User = "trackarr";
        Group = "trackarr";
        Restart = "on-failure";
        RestartSec = "5s";
        NoNewPrivileges = true;
        ProtectSystem = "strict";
        ProtectHome = true;
        PrivateTmp = true;
        PrivateDevices = true;
        ReadWritePaths = [ cfg.dataDir ];
      };
    };

    # .backup takes a consistent copy while the server keeps writing.
    systemd.services.trackarr-backup = {
      description = "Back up the Trackarr database";
      serviceConfig = { Type = "oneshot"; User = "trackarr"; Group = "trackarr"; };
      path = [ pkgs.sqlite pkgs.coreutils pkgs.findutils ];
      # backups/ is made here, not by tmpfiles: tmpfiles refuses to go below a dataDir whose parent has another owner.
      script = ''
        mkdir -p ${cfg.dataDir}/backups
        sqlite3 ${db} ".backup '${cfg.dataDir}/backups/trackarr-$(date +%F).db'"
        find ${cfg.dataDir}/backups -name 'trackarr-*.db' -mtime +${toString cfg.keepBackupDays} -delete
      '';
    };
    systemd.timers.trackarr-backup = {
      wantedBy = [ "timers.target" ];
      timerConfig = { OnCalendar = "03:35"; Persistent = true; };
    };

    networking.firewall.interfaces = lib.genAttrs cfg.openFirewallOn (_: { allowedTCPPorts = [ cfg.port ]; });
  };
}
