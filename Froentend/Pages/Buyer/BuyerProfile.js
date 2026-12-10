// Pages/Buyer/BuyerProfile.js
import React, { useState, useEffect, useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { View, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { useFonts, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { useSession, useAuth } from "../../context/AuthContext";
import { useFeedback } from "../../components/feedback";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Ionicons } from "@expo/vector-icons";
import { BASE_URL } from "../../config";
import { buyerColors as THEME } from "../../theme/buyer";

const MENU_ITEMS = [
  { icon:"receipt-outline",     lib:"ion", label:"My Orders",      screen:"MyOrders",      color:"#1565c0", bg:"#e3f2fd" },
  { icon:"heart-outline",       lib:"ion", label:"Saved Farms",    screen:"SavedFarms",    color:"#c62828", bg:"#ffebee" },
  { icon:"chatbubble-outline",  lib:"ion", label:"Messages",       screen:"ChatList",      color:"#6a1b9a", bg:"#f3e5f5" },
  { icon:"notifications-outline",lib:"ion",label:"Notifications",  screen:"Notifications", color:"#b07d00", bg:"#fff8e1" },
  { icon:"pencil-outline",      lib:"ion", label:"Edit Profile",   screen:"EditProfile",   color:"#C2410C", bg:"#FFF1E8" },
];

function InfoRow({icon,label,value}) {
  return (
    <View style={{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:10,borderBottomWidth:1,borderBottomColor:"#f0f5f0"}}>
      <MaterialCommunityIcons name={icon} size={18} color={THEME.textLight}/>
      <View style={{flex:1}}>
        <Text style={{fontSize:11,fontFamily:"Poppins_400Regular",color:THEME.textLight}}>{label}</Text>
        <Text style={{fontSize:13,fontFamily:"Poppins_600SemiBold",color:THEME.textDark}}>{value||"N/A"}</Text>
      </View>
    </View>
  );
}

export default function BuyerProfile({navigation,route}) {
  const session=useSession(route);
  const {token,buyerId}=session;
  const fName=route?.params?.firstName||session.user?.first_name;
  const lName=route?.params?.lastName||session.user?.last_name;
  const {signOut}=useAuth();
  const {confirm}=useFeedback();
  async function handleLogout(){
    const ok=await confirm({title:"Sign out?",message:"You will need to sign in again to use your account.",confirmLabel:"Sign out",destructive:true,icon:"log-out-outline"});
    if(!ok)return;
    await signOut();
    navigation.reset({index:0,routes:[{name:"OpenPage"}]});
  }
  const [profile,setProfile]=useState(null);
  const [loading,setLoading]=useState(true);
  const [fontsLoaded]=useFonts({Poppins_400Regular,Poppins_500Medium,Poppins_600SemiBold,Poppins_700Bold,Poppins_800ExtraBold});

  useFocusEffect(useCallback(()=>{ fetchProfile(); },[token,buyerId]));

  async function fetchProfile(){
    try{const res=await fetch(BASE_URL+"/buyers/"+buyerId+"/profile",{headers:{Authorization:"Bearer "+token}});const data=await res.json();if(data.success)setProfile(data.data);}
    catch(err){console.error(err.message);}finally{setLoading(false);}
  }

  const initials = profile ? (profile.first_name[0]+(profile.last_name?.[0]||"")).toUpperCase() : (fName?.[0]||"B").toUpperCase();

  if(!fontsLoaded||loading) return <View style={{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:THEME.bg}}><ActivityIndicator size="large" color={THEME.primary}/></View>;

  return (
    <View style={{flex:1,backgroundColor:THEME.bg}}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg}/>
      <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:20,paddingTop:52,paddingBottom:16}}>
        <TouchableOpacity accessibilityLabel="Back" onPress={()=>navigation.goBack()} style={{marginRight:12}}><Ionicons name="arrow-back" size={22} color={THEME.textDark}/></TouchableOpacity>
        <Text style={{fontSize:20,fontFamily:"Poppins_800ExtraBold",color:THEME.textDark}}>My Profile</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:20,paddingBottom:40}}>
        {/* Avatar */}
        <View style={{alignItems:"center",marginBottom:24}}>
          <View style={{width:90,height:90,borderRadius:45,backgroundColor:THEME.primary,alignItems:"center",justifyContent:"center",marginBottom:12}}>
            <Text style={{fontSize:32,fontFamily:"Poppins_800ExtraBold",color:"#fff"}}>{initials}</Text>
          </View>
          <Text style={{fontSize:20,fontFamily:"Poppins_800ExtraBold",color:THEME.textDark}}>
            {profile?.first_name||fName} {profile?.last_name||lName}
          </Text>
          <Text style={{fontSize:13,fontFamily:"Poppins_400Regular",color:THEME.textLight}}>{profile?.business_name}</Text>
          <View style={{backgroundColor:THEME.primaryBg,paddingHorizontal:14,paddingVertical:5,borderRadius:20,marginTop:8}}>
            <Text style={{fontSize:12,fontFamily:"Poppins_600SemiBold",color:THEME.primary}}>Buyer Account</Text>
          </View>
        </View>

        {/* Profile Info */}
        <View style={{backgroundColor:THEME.card,borderRadius:16,padding:16,borderWidth:1,borderColor:THEME.border,marginBottom:20}}>
          <Text style={{fontSize:13,fontFamily:"Poppins_700Bold",color:THEME.textDark,marginBottom:8}}>Account Details</Text>
          <InfoRow icon="email-outline"      label="Email"         value={profile?.email}/>
          <InfoRow icon="phone-outline"      label="Mobile"        value={profile?.mobile}/>
          <InfoRow icon="map-marker-outline" label="District"      value={profile?.district}/>
          <InfoRow icon="domain"             label="Business"      value={profile?.business_name}/>
          <InfoRow icon="card-account-details-outline" label="Reg No" value={profile?.business_reg_no}/>
          <InfoRow icon="store-outline"      label="Business Type" value={profile?.business_type}/>
        </View>

        {/* Menu */}
        <View style={{backgroundColor:THEME.card,borderRadius:16,padding:8,borderWidth:1,borderColor:THEME.border,marginBottom:20}}>
          {MENU_ITEMS.map((item,i)=>(
            <TouchableOpacity key={i} activeOpacity={0.75}
              onPress={()=>navigation.navigate(item.screen,{token,buyerId})}
              style={{flexDirection:"row",alignItems:"center",gap:12,padding:12,borderRadius:12}}>
              <View style={{width:40,height:40,borderRadius:12,backgroundColor:item.bg,alignItems:"center",justifyContent:"center"}}>
                <Ionicons name={item.icon} size={20} color={item.color}/>
              </View>
              <Text style={{flex:1,fontSize:14,fontFamily:"Poppins_600SemiBold",color:THEME.textDark}}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={18} color={THEME.textLight}/>
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity activeOpacity={0.8}
          onPress={handleLogout} testID="buyer-logout"
          style={{backgroundColor:"#ffebee",borderRadius:16,paddingVertical:15,alignItems:"center",flexDirection:"row",justifyContent:"center",gap:8,borderWidth:1,borderColor:"#ffcdd2"}}>
          <MaterialCommunityIcons name="logout" size={18} color="#c62828"/>
          <Text style={{fontSize:14,fontFamily:"Poppins_700Bold",color:"#c62828"}}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}