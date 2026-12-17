{
  description = "Watch Tracker: the claude.ai artifact self-hosted on the home LAN, reading Jellyfin, Sonarr and Radarr";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.05";

  outputs = { self, nixpkgs }:
    let
      system = "x86_64-linux";
      pkgs = nixpkgs.legacyPackages.${system};
      nodejs = pkgs.nodejs_24;

      watch-tracker = pkgs.stdenv.mkDerivation {
        pname = "watch-tracker";
        version = (builtins.fromJSON (builtins.readFile ./package.json)).version;
        src = self;
        nativeBuildInputs = [ nodejs pkgs.makeWrapper ];
        dontBuild = true;
        doCheck = true;
        checkPhase = "node --test";
        installPhase = ''
          mkdir -p $out/lib/watch-tracker $out/bin
          cp -r server.mjs lib public scripts package.json $out/lib/watch-tracker/
          makeWrapper ${nodejs}/bin/node $out/bin/watch-tracker --add-flags $out/lib/watch-tracker/server.mjs
          makeWrapper ${nodejs}/bin/node $out/bin/watch-tracker-import --add-flags $out/lib/watch-tracker/scripts/import.mjs
        '';
        meta.mainProgram = "watch-tracker";
      };
    in
    {
      packages.${system}.default = watch-tracker;
      nixosModules.default = { lib, ... }: {
        imports = [ ./module.nix ];
        services.watch-tracker.package = lib.mkDefault watch-tracker;
      };
    };
}
