import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Pattern,
  Rect,
  Stop,
} from 'react-native-svg';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Rect x="1" y="1" width="38" height="38" rx="12" fill="#0B8176" />
      <Path d="M9 12q6-2 11 2 5-4 11-2v15q-6-2-11 2-5-4-11-2z" fill="#DDFFF2" />
      <Path d="M20 16v10" stroke="#0B8176" strokeWidth="2" />
      <Path d="m26 7 1.2 2.5L30 11l-2.8 1.2L26 15l-1.2-2.8L22 11l2.8-1.5z" fill="#FFD37D" />
    </Svg>
  );
}
export function Echo({ state = 'idle', small = false }: { state?: VoiceState; small?: boolean }) {
  const lift = useRef(new Animated.Value(0)).current;
  const [frame, setFrame] = useState(false);
  useEffect(() => {
    if (small) return;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(lift, {
          toValue: 1,
          duration: state === 'listening' ? 430 : 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(lift, {
          toValue: 0,
          duration: state === 'listening' ? 430 : 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [lift, state, small]);
  useEffect(() => {
    if (state !== 'speaking') return;
    const timer = setInterval(() => setFrame((v) => !v), 190);
    return () => clearInterval(timer);
  }, [state]);
  const face = (
    <G>
      <Ellipse cx="142" cy="166" rx="38" ry="5" fill="#5E998A" opacity=".16" />
      <Path
        d="M105 144q-7 6-14 1-4-3 4-8l8-5m64 11q7 9 14 4 2-4-6-10l-6-4"
        fill="#57AB91"
        stroke="#447F72"
        strokeWidth="1.8"
      />
      <Path
        d="M124 145q-1 12-7 13-6 1-7-3 1-4 6-13m32 2 9 9q7 2 8-2 1-3-8-11"
        fill="#48796D"
        stroke="#385F56"
        strokeWidth="1.7"
      />
      <Path
        d="M88 103c0-26 19-48 51-48 31 0 54 20 54 47 0 16-7 30-21 39-14 10-34 11-48 8l-16 6q-5 2-4-4l2-12c-12-8-18-20-18-36z"
        fill="url(#body)"
        stroke="#497F70"
        strokeWidth="2.5"
      />
      <Path
        d="M103 80q13-19 34-18"
        stroke="#EDFFDD"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M89 103c-9-66 94-81 104-15l1 12"
        fill="none"
        stroke="#214C4B"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <Path
        d="M89 92c2-24 13-39 31-47 25-11 57-1 68 22"
        fill="none"
        stroke="#5B8880"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <G rotation="-8" origin="89,104">
        <Rect x="80" y="90" width="16" height="33" rx="8" fill="#264E4A" />
        <Rect x="79" y="93" width="9" height="25" rx="4.5" fill="#5D8980" />
      </G>
      <G rotation="10" origin="191,104">
        <Rect x="184" y="88" width="16" height="33" rx="8" fill="#264E4A" />
        <Rect x="193" y="91" width="8" height="25" rx="4" fill="#659488" />
      </G>
      <Ellipse cx="115" cy="117" rx="7" ry="3.8" fill="#F7A99A" />
      <Ellipse cx="168" cy="117" rx="7" ry="3.8" fill="#F7A99A" />
      <Ellipse cx="122" cy="106" rx="4.4" ry="7" fill="#213E37" />
      <Ellipse cx="159" cy="106" rx="4.4" ry="7" fill="#213E37" />
      <Circle cx="123.2" cy="103.5" r="1.3" fill="white" />
      <Circle cx="160.2" cy="103.5" r="1.3" fill="white" />
      {state === 'speaking' && frame ? (
        <Ellipse cx="141" cy="119" rx="6" ry="5" fill="#344B40" />
      ) : (
        <Path
          d="M134 116q6 9 13-1"
          fill="none"
          stroke="#284239"
          strokeWidth="3.1"
          strokeLinecap="round"
        />
      )}
      <Path d="M194 116q-1 16-23 16" fill="none" stroke="#294E47" strokeWidth="3.3" />
      <Rect x="162" y="128.5" width="13" height="6.6" rx="3.3" fill="#294E47" />
    </G>
  );
  const defs = (
    <Defs>
      <LinearGradient id="body" x1="0" y1="0" x2="0.8" y2="1">
        <Stop offset="0" stopColor="#DBF9BD" />
        <Stop offset=".53" stopColor="#A8DFAF" />
        <Stop offset="1" stopColor="#7AC3A4" />
      </LinearGradient>
    </Defs>
  );
  if (small)
    return (
      <Svg width={35} height={35} viewBox="71 35 137 134">
        {defs}
        {face}
      </Svg>
    );
  return (
    <View style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 320 200"
        preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute' }}
      >
        <Defs>
          <Pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse">
            <Circle cx="1" cy="1" r=".72" fill="#ACCFC3" />
          </Pattern>
        </Defs>
        <Rect width="320" height="200" fill="#E8F5EC" />
        <Rect width="320" height="200" fill="url(#dots)" opacity=".68" />
        <Ellipse
          cx="161"
          cy="108"
          rx="95"
          ry="70"
          stroke="#C1DFCA"
          strokeWidth=".85"
          fill="#E0F1E3"
        />
        <Ellipse cx="161" cy="108" rx="114" ry="83" stroke="#C8E1CE" strokeWidth=".8" fill="none" />
        <Path d="m67 74 2-7 2 7 7 2-7 2-2 7-2-7-7-2z" fill="#E7AD48" />
        <Path d="m241 124 2-6 2 6 6 2-6 2-2 6-2-6-6-2z" fill="#60A990" />
        <G rotation="12" origin="228,57">
          <Rect x="211" y="47" width="31" height="22" rx="8" fill="#fff" stroke="#AACAB9" />
          {[5, 11, 15, 8].map((h, i) => (
            <Line
              key={i}
              x1={220 + i * 4}
              x2={220 + i * 4}
              y1={58 - h / 2}
              y2={58 + h / 2}
              stroke="#559B84"
              strokeWidth="2"
              strokeLinecap="round"
            />
          ))}
        </G>
        <Circle cx="83" cy="142" r="2.5" fill="#90C0A6" />
        <Circle cx="246" cy="88" r="2" fill="#A7CDB8" />
      </Svg>
      {(state === 'listening' || state === 'speaking') && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            height: '80%',
            aspectRatio: 1.45,
            borderWidth: 2,
            borderRadius: 100,
            borderColor: '#4DAD86',
            opacity: lift.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0.08] }),
            transform: [
              { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1.18] }) },
            ],
          }}
        />
      )}
      <Animated.View
        style={{
          width: '88%',
          height: '96%',
          transform: [
            { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [2, -3] }) },
          ],
        }}
      >
        <Svg width="100%" height="100%" viewBox="32 15 217 164">
          {defs}
          {face}
        </Svg>
      </Animated.View>
    </View>
  );
}
export function TopicArt({ index }: { index: number }) {
  const stroke = '#514D41';
  return (
    <Svg width={76} height={68} viewBox="0 0 82 72">
      {index === 0 ? (
        <G rotation="-8" origin="42,39">
          <Ellipse cx="42" cy="57" rx="26" ry="5" fill="#D6AD77" opacity=".38" />
          <Ellipse
            cx="41"
            cy="54"
            rx="26"
            ry="5"
            fill="#EBA65D"
            stroke={stroke}
            strokeWidth="1.7"
          />
          <Path d="M57 31q14-4 13 5-1 10-16 10" fill="none" stroke={stroke} strokeWidth="6" />
          <Path d="M57 31q14-4 13 5-1 10-16 10" fill="none" stroke="#F6C592" strokeWidth="3" />
          <Path d="M21 29q1 24 16 25h6q15 0 17-25" fill="#F3BD7C" stroke={stroke} strokeWidth="2" />
          <Ellipse
            cx="40"
            cy="29"
            rx="19.5"
            ry="5.2"
            fill="#FFF1D8"
            stroke={stroke}
            strokeWidth="1.8"
          />
          <Ellipse cx="40" cy="30" rx="15.4" ry="2.6" fill="#916243" />
          <Path
            d="M31 37q0 6 3 9M35 21q-6-5 0-11m9 10q7-4 3-9"
            stroke={stroke}
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
          />
        </G>
      ) : index === 1 ? (
        <G rotation="10" origin="42,39">
          <Ellipse cx="43" cy="62" rx="24" ry="3" fill="#9DBEDC" />
          <Path d="M34 18v-6q0-3 3-3h10q3 0 3 3v7" fill="none" stroke="#3A5468" strokeWidth="3.6" />
          <Rect
            x="22"
            y="17"
            width="39"
            height="40"
            rx="7"
            fill="#8CB9DE"
            stroke="#38556C"
            strokeWidth="2"
          />
          <Path d="M31 19v36m21-36v36" stroke="#4A7898" strokeWidth="3" />
          <Rect x="29" y="56" width="5" height="5" rx="2" fill="#38556C" />
          <Rect x="51" y="56" width="5" height="5" rx="2" fill="#38556C" />
          <Path d="m39 29 10-3 3 10-10 4z" fill="#FFDC88" stroke="#5A6B68" strokeWidth="1.5" />
          <Path d="m41 44 6 2" stroke="white" strokeWidth="3" />
        </G>
      ) : (
        <G rotation="-6" origin="41,39">
          <Ellipse cx="41" cy="59" rx="27" ry="4" fill="#C1ACD4" />
          <Path d="M33 24v-6q0-3 4-3h10q3 0 3 3v6" fill="none" stroke="#544557" strokeWidth="3.5" />
          <Rect
            x="16"
            y="23"
            width="51"
            height="33"
            rx="5"
            fill="#B494C8"
            stroke="#51435A"
            strokeWidth="2"
          />
          <Path
            d="M17 25q0-3 4-3h41q5 0 5 4v9q-22 10-50 1z"
            fill="#CFB6DE"
            stroke="#51435A"
            strokeWidth="1.8"
          />
          <Rect
            x="37"
            y="35"
            width="9"
            height="9"
            rx="2"
            fill="#F8D38E"
            stroke="#51435A"
            strokeWidth="1.6"
          />
          <Path d="M20 47v4h7" stroke="#E8D3EF" strokeWidth="2" fill="none" />
        </G>
      )}
    </Svg>
  );
}
