// Pages/Buyer/SavedFarms.js
import React, { useState, useEffect, useCallback } from "react";
import { View, Text, FlatList, TouchableOpacity, StatusBar, ActivityIndicator, RefreshControl, Alert } from "react-native";
import { useFonts, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Ionicons } from "@expo/vector-icons";
import { BASE_URL } from "../../config";

const THEME = { primary:"#4a6741",primaryDark:"#2e5c29",primaryBg:"#e8f5e9",gold:"#b07d00",bg:"#f7f9f4",card:"#ffffff",border:"#dce8dc",textDark:"#1c3d1a",textMid:"#4a6741",textLight:"#7a9e76" };

export default function SavedFarms({navigation,route}) {
  const {token,buyerId}=route?.params||{};
  const [farms,setFarms]=useState([]);
  const [loading,setLoading]=useState(true);
  const [refreshing,setRefreshing]=useState(false);
  const [fontsLoaded]=useFonts({Poppins_400Regular,Poppins_500Medium,Poppins_600SemiBold,Poppins_700Bold,Poppins_800ExtraBold});

  const fetchFarms=useCallback(async()=>{
    try{const res=await fetch(`${BASE_URL}/saved-farms/buyer/${buyerId}`,{headers:{Authorization:`Bearer ${token}`,"ngrok-skip-browser-warning":"true"}});const data=await res.json();if(data.success)setFarms(data.data);}
    catch(err){console.error(err.message);}finally{setLoading(false);setRefreshing(false);}
  },[token,buyerId]);

  useEffect(()=>{fetchFarms();},[]);

  async function handleUnsave(farmerId,farmName){
    Alert.alert("Remove Farm",`Remove ${farmName} from saved farms?`,[
      {text:"Cancel",style:"cancel"},
      {text:"Remove",style:"destructive",onPress:async()=>{
        try{
          await fetch(`${BASE_URL}/saved-farms/${farmerId}`,{method:"DELETE",headers:{Authorization:`Bearer ${token}`,"ngrok-skip-browser-warning":"true"}});
          setFarms(prev=>prev.filter(f=>f.farmer_id!==farmerId));
        }catch{Alert.alert("Error","Could not remove farm");}
      }},
    ]);
  }

  if(!fontsLoaded) return <ActivityIndicator style={{flex:1}} color={THEME.primary}/>;

  return (
    <View style={{flex:1,backgroundColor:THEME.bg}}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg}/>
      <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:20,paddingTop:52,paddingBottom:16}}>
        <TouchableOpacity onPress={()=>navigation.goBack()} style={{marginRight:12}}><Ionicons name="arrow-back" size={22} color={THEME.textDark}/></TouchableOpacity>
        <Text style={{fontSize:20,fontFamily:"Poppins_800ExtraBold",color:THEME.textDark}}>Saved Farms</Text>
      </View>

      {loading?(
        <ActivityIndicator style={{marginTop:60}} color={THEME.primary} size="large"/>
      ):(
        <FlatList
          data={farms}
          keyExtractor={item=>item.id.toString()}
          contentContainerStyle={{paddingHorizontal:20,paddingBottom:40}}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{setRefreshing(true);fetchFarms();}} tintColor={THEME.primary}/>}
          ListEmptyComponent={
            <View style={{alignItems:"center",marginTop:80}}>
              <MaterialCommunityIcons name="heart-outline" size={52} color={THEME.textLight}/>
              <Text style={{fontSize:15,fontFamily:"Poppins_600SemiBold",color:THEME.textLight,marginTop:12}}>No saved farms yet</Text>
              <Text style={{fontSize:13,fontFamily:"Poppins_400Regular",color:THEME.textLight,marginTop:4}}>Save farms to find them quickly</Text>
              <TouchableOpacity onPress={()=>navigation.navigate("VegetableList",{token,buyerId})}
                style={{marginTop:20,backgroundColor:THEME.primaryBg,paddingHorizontal:20,paddingVertical:12,borderRadius:12}}>
                <Text style={{fontSize:13,fontFamily:"Poppins_700Bold",color:THEME.primary}}>Browse Vegetables</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({item})=>(
            <View style={{backgroundColor:THEME.card,borderRadius:16,padding:16,borderWidth:1,borderColor:THEME.border,marginBottom:12,shadowColor:THEME.primaryDark,shadowOpacity:0.05,shadowRadius:4,shadowOffset:{width:0,height:2},elevation:1}}>
              <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
                <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
                  <View style={{width:48,height:48,borderRadius:14,backgroundColor:THEME.primaryBg,alignItems:"center",justifyContent:"center"}}>
                    <MaterialCommunityIcons name="barn" size={26} color={THEME.primary}/>
                  </View>
                  <View>
                    <Text style={{fontSize:14,fontFamily:"Poppins_700Bold",color:THEME.textDark}}>{item.farm_name}</Text>
                    <Text style={{fontSize:12,fontFamily:"Poppins_400Regular",color:THEME.textLight}}>{item.first_name} {item.last_name}</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={()=>handleUnsave(item.farmer_id,item.farm_name)}>
                  <Ionicons name="heart" size={22} color="#c62828"/>
                </TouchableOpacity>
              </View>

              <View style={{flexDirection:"row",gap:8,marginBottom:12}}>
                <View style={{backgroundColor:THEME.primaryBg,paddingHorizontal:10,paddingVertical:5,borderRadius:10,flexDirection:"row",alignItems:"center",gap:4}}>
                  <MaterialCommunityIcons name="map-marker-outline" size={12} color={THEME.primary}/>
                  <Text style={{fontSize:11,fontFamily:"Poppins_500Medium",color:THEME.primary}}>{item.district}</Text>
                </View>
                <View style={{backgroundColor:"#e3f2fd",paddingHorizontal:10,paddingVertical:5,borderRadius:10,flexDirection:"row",alignItems:"center",gap:4}}>
                  <MaterialCommunityIcons name="sprout" size={12} color="#1565c0"/>
                  <Text style={{fontSize:11,fontFamily:"Poppins_500Medium",color:"#1565c0"}}>{item.active_listings} listings</Text>
                </View>
              </View>

              <View style={{flexDirection:"row",gap:10}}>
                <TouchableOpacity activeOpacity={0.8}
                  onPress={()=>navigation.navigate("VegetableList",{token,buyerId,farmerId:item.farmer_id})}
                  style={{flex:1,backgroundColor:THEME.primary,borderRadius:12,paddingVertical:10,alignItems:"center"}}>
                  <Text style={{fontSize:12,fontFamily:"Poppins_700Bold",color:"#fff"}}>View Listings</Text>
                </TouchableOpacity>
                <TouchableOpacity activeOpacity={0.8}
                  onPress={()=>navigation.navigate("ChatScreen",{farmerId:item.farmer_id,farmerName:item.farm_name,token})}
                  style={{flex:1,backgroundColor:THEME.primaryBg,borderRadius:12,paddingVertical:10,alignItems:"center",borderWidth:1,borderColor:THEME.border}}>
                  <Text style={{fontSize:12,fontFamily:"Poppins_700Bold",color:THEME.primary}}>Message</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}