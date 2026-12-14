using UnrealBuildTool;
public class HimmelEditorTarget : TargetRules
{
    public HimmelEditorTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("Himmel");
    }
}
