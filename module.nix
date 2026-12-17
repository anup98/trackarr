# NixOS module: the Watch Tracker server on a plain-HTTP LAN port, and a nightly database backup.
{ config, lib, pkgs, ... }:

let
  cfg = config.services.watch-tracker;
  db = "${cfg.dataDir}/watch.db";
in
{
  options.services.watch-tracker = {
    enable = lib.mkEnableOption "the Watch Tracker app";
    package = lib.mkOption { type = lib.types.package; description = "The Watch Tracker package."; };
    port = lib.mkOption { type = lib.types.port; default = 8075; description = "Port the server listens on."; };
    dataDir = lib.mkOption { type = lib.types.str; default = "/var/lib/watch-tracker"; description = "Holds watch.db and backups/."; };
    jellyfinUser = lib.mkOption { type = lib.types.str; description = "Jellyfin user whose watched status is read."; };
    jellyfinKeyFile = lib.mkOption { type = lib.types.path; description = "File holding only the Jellyfin API key."; };
    arrEnvFile = lib.mkOption { type = lib.types.path; description = "Env file with SONARR_API_KEY and RADARR_API_KEY (other lines are ignored)."; };
    openFirewallOn = lib.mkOption { type = lib.types.listOf lib.types.str; default = [ ]; description = "Interfaces to open the port on."; };
    keepBackupDays = lib.mkOption { type = lib.types.ints.positive; default = 30; description = "Days of nightly backups to keep."; };
  };

  config = lib.mkIf cfg.enable {
    users.users.watch-tracker = { isSystemUser = true; group = "watch-tracker"; home = cfg.dataDir; };
    users.groups.watch-tracker = { };
    systemd.tmpfiles.rules = [ "d ${cfg.dataDir} 0750 watch-tracker watch-tracker -" ];

    systemd.services.watch-tracker = {
      description = "Watch Tracker server";
      wantedBy = [ "multi-user.target" ];
      after = [ "network.target" "jellyfin.service" ];
      environment = {
        HOST = "0.0.0.0";
        PORT = toString cfg.port;
        WATCH_DB = db;
        JELLYFIN_USER = cfg.jellyfinUser;
      };
      serviceConfig = {
        ExecStart = lib.getExe cfg.package;
        # Root-only key files reach the service as credentials; the server reads them from $CREDENTIALS_DIRECTORY.
        LoadCredential = [ "jellyfin.key:${cfg.jellyfinKeyFile}" "stack.env:${cfg.arrEnvFile}" ];
        User = "watch-tracker";
        Group = "watch-tracker";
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
    systemd.services.watch-tracker-backup = {
      description = "Back up the Watch Tracker database";
      serviceConfig = { Type = "oneshot"; User = "watch-tracker"; Group = "watch-tracker"; };
      path = [ pkgs.sqlite pkgs.coreutils pkgs.findutils ];
      # backups/ is made here, not by tmpfiles: tmpfiles refuses to go below a dataDir whose parent has another owner.
      script = ''
        mkdir -p ${cfg.dataDir}/backups
        sqlite3 ${db} ".backup '${cfg.dataDir}/backups/watch-$(date +%F).db'"
        find ${cfg.dataDir}/backups -name 'watch-*.db' -mtime +${toString cfg.keepBackupDays} -delete
      '';
    };
    systemd.timers.watch-tracker-backup = {
      wantedBy = [ "timers.target" ];
      timerConfig = { OnCalendar = "03:35"; Persistent = true; };
    };

    networking.firewall.interfaces = lib.genAttrs cfg.openFirewallOn (_: { allowedTCPPorts = [ cfg.port ]; });
  };
}
