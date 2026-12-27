using UnrealBuildTool;
using System.Collections.Generic;

public class Compostela997EditorTarget : TargetRules
{
	public Compostela997EditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.V5;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_4;
		ExtraModuleNames.Add("Compostela997");
	}
}
