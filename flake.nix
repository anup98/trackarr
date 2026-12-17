{
  description = "Trackarr: the claude.ai artifact self-hosted on the home LAN, reading Jellyfin, Sonarr and Radarr";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.05";

  outputs = { self, nixpkgs }:
    let
      system = "x86_64-linux";
      pkgs = nixpkgs.legacyPackages.${system};
      nodejs = pkgs.nodejs_24;

      trackarr = pkgs.stdenv.mkDerivation {
        pname = "trackarr";
        version = (builtins.fromJSON (builtins.readFile ./package.json)).version;
        src = self;
        nativeBuildInputs = [ nodejs pkgs.makeWrapper ];
        dontBuild = true;
        doCheck = true;
        checkPhase = "node --test";
        installPhase = ''
          mkdir -p $out/lib/trackarr $out/bin
          cp -r server.mjs lib public scripts package.json $out/lib/trackarr/
          makeWrapper ${nodejs}/bin/node $out/bin/trackarr --add-flags $out/lib/trackarr/server.mjs
          makeWrapper ${nodejs}/bin/node $out/bin/trackarr-import --add-flags $out/lib/trackarr/scripts/import.mjs
        '';
        meta.mainProgram = "trackarr";
      };
    in
    {
      packages.${system}.default = trackarr;
      nixosModules.default = { lib, ... }: {
        imports = [ ./module.nix ];
        services.trackarr.package = lib.mkDefault trackarr;
      };
    };
}
