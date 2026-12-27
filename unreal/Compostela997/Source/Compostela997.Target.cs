using UnrealBuildTool;
using System.Collections.Generic;

public class Compostela997Target : TargetRules
{
	public Compostela997Target(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.V5;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_4;
		ExtraModuleNames.Add("Compostela997");
	}
}
