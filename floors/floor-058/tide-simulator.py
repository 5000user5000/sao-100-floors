"""
Floor 058: Glass-Tide Citadel — Mist-Locked Mirror Lake (v0.5)
Simulates the 90-minute forced tide cycle, observatory bell-tower acoustics,
11:58 pocket-watch quest window, and Prototype Blade #3 (Kagami-mizu) resonance.
"""

import math
from dataclasses import dataclass


@dataclass
class Floor058State:
    minute: int
    tide_phase: str
    water_level_m: float
    stone_bridge_submerged: bool
    fog_height_m: float
    fog_visibility_m: float
    sprint_friction_modifier: float
    slide_inertia_m: float
    bell_tower_acoustics: str
    quest_window_status: str
    kagami_mizu_status: str


def simulate_floor_058(
    minute: int,
    has_kagami_mizu: bool = False,
    bell_valve_calibrated: bool = False,
    kyle_watch_returned: bool = False,
) -> Floor058State:
    """
    Simulate physical and narrative world states for Floor 058.
    :param minute: Elapsed minutes in current 90-minute cycle (0 - 89)
    :param has_kagami_mizu: Whether player equips Prototype Blade #3 (Kagami-mizu)
    :param bell_valve_calibrated: World flag `flag_f058_bell_valve_calibrated`
    :param kyle_watch_returned: World flag `flag_f058_kyle_pocket_watch_returned`
    """
    cycle_min = minute % 90
    rad = (cycle_min / 90.0) * 2 * math.pi - (math.pi / 2)
    normalized_tide = (math.sin(rad) + 1.0) / 2.0  # 0.0 (Low Tide) -> 1.0 (High Tide)

    # 1. 水位與鹽蝕石橋淹沒判定
    water_level_m = round(0.20 + normalized_tide * 1.80, 2)
    stone_bridge_submerged = water_level_m >= 1.15

    # 2. 平流低霧高度與能見度（受鐘樓排水閥門校準旗標影響）
    max_fog_height = 1.10 if bell_valve_calibrated else 2.00
    fog_height_m = round(normalized_tide * max_fog_height, 2)

    min_vis = 18.0 if bell_valve_calibrated else 4.5
    fog_visibility_m = round(120.0 - (normalized_tide ** 1.4) * (120.0 - min_vis), 1)

    # 3. 潮汐階段、摩擦係數與濕滑白石側滑慣性 (對齊 README 0.4m 物理錨點)
    if normalized_tide < 0.25:
        tide_phase = "退潮無霧期 (Clear Mirror Ebb)"
        friction = 0.92
        slide_inertia_m = 0.05
    elif normalized_tide < 0.75:
        tide_phase = "潮汐過渡期 (Shifting Salt Tide)"
        friction = 0.78
        slide_inertia_m = 0.22
    else:
        tide_phase = "漲潮濃霧期 (Peak Advection Fog)"
        friction = 0.64
        slide_inertia_m = 0.40

    # 4. 觀星潮汐聖殿鐘樓聲學狀態
    if bell_valve_calibrated:
        acoustics = "【已校準】中空石柱奏出純五度海風和聲，提供濃霧方位指引"
    else:
        acoustics = "【閥門毀損】每 15 秒發出失調低頻沉悶共鳴，干擾聽聲辨位"

    # 5. 《鹽蝕的銘文拓本與 11:58 的懷錶》支線與凱爾狀態
    if 38 <= cycle_min <= 52:
        quest_status = "★ 可觸發支線《鹽蝕的銘文拓本與 11:58 的懷錶》（西礁柱廊哨站）"
    else:
        quest_status = "非支線濃霧窗口（等待 T+38m ~ T+52m 漲潮濃霧期）"

    if kyle_watch_returned:
        quest_status += " | 凱爾已收下 11:58 懷錶（免除情報手續費＋獲得暗礁避霧圖）"

    # 6. 第三把試作劍《鏡水》高頻共振與 Boss 戰連動
    if has_kagami_mizu:
        blade_status = (
            "已裝備《鏡水》：消除水霧表面張力阻力（收招硬直 -0.35s），"
            "Boss 戰可破除水膜偏折並觸發 Phase 3 排氣閥共鳴掉落《裂開的潮汐懷表》"
        )
    else:
        blade_status = "未裝備《鏡水》：受高鹽水霧阻力影響，維持標準連擊硬直與常規 Boss 戰流程"

    return Floor058State(
        minute=cycle_min,
        tide_phase=tide_phase,
        water_level_m=water_level_m,
        stone_bridge_submerged=stone_bridge_submerged,
        fog_height_m=fog_height_m,
        fog_visibility_m=fog_visibility_m,
        sprint_friction_modifier=friction,
        slide_inertia_m=slide_inertia_m,
        bell_tower_acoustics=acoustics,
        quest_window_status=quest_status,
        kagami_mizu_status=blade_status,
    )


if __name__ == "__main__":
    print("=== 第 058 層《琉璃汐城・霧鎖鏡湖》v0.5 世界狀態模擬 ===")
    for sample_min in (0, 22, 45, 70):
        s = simulate_floor_058(
            sample_min,
            has_kagami_mizu=True,
            bell_valve_calibrated=(sample_min == 70),
            kyle_watch_returned=(sample_min >= 45),
        )
        print(
            f"\n[T+{s.minute:02d}m] {s.tide_phase}\n"
            f"  水位: {s.water_level_m}m (石橋淹沒: {s.stone_bridge_submerged}) | "
            f"霧高: {s.fog_height_m}m | 能見度: {s.fog_visibility_m}m | 側滑慣性: {s.slide_inertia_m}m\n"
            f"  聲學: {s.bell_tower_acoustics}\n"
            f"  劇情: {s.quest_window_status}\n"
            f"  武器: {s.kagami_mizu_status}"
        )
